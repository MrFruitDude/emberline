/* Outgoing TLS 1.2 and 1.3 for Emberline, over the system's OpenSSL.
 *
 * The caller owns the socket, which may be non-blocking, and closes it after ember_tls_free.
 * A connection carries no data until its handshake and its trust check have both passed. */
#include <openssl/err.h>
#include <openssl/sha.h>
#include <openssl/ssl.h>
#include <openssl/x509.h>
#include <pthread.h>
#include <signal.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

enum { TRUST_CLOUD = 0, TRUST_PINNED = 1, TRUST_LAN = 2 };

/* Handshake: 0 is done. Read and write: a positive byte count, or 0 when the peer closed. */
enum {
    EMBER_WANT_READ = -1,
    EMBER_WANT_WRITE = -2,
    EMBER_FAILED = -3,
    EMBER_UNTRUSTED = -4,
    EMBER_NOT_READY = -5
};

typedef struct {
    SSL *ssl;
    int trust;
    int ready;
    int dead;
    int have_pin;
    unsigned char pin[SHA256_DIGEST_LENGTH];
    unsigned char key[SHA256_DIGEST_LENGTH];
    /* Names the peer and how it is trusted. Empty when nothing may be remembered. */
    char peer[256];
} ember_tls;

/* Sessions to pick up again, so a repeat connection skips the certificate work. A session is only
 * ever offered to the same peer under the same trust. */
enum { REMEMBERED = 16 };
static struct {
    char peer[256];
    SSL_SESSION *session;
    unsigned long age;
} memory[REMEMBERED];
static unsigned long memory_clock;
static pthread_mutex_t memory_lock = PTHREAD_MUTEX_INITIALIZER;

static SSL_SESSION *recall(const char *peer) {
    SSL_SESSION *found = NULL;
    pthread_mutex_lock(&memory_lock);
    for (int i = 0; i < REMEMBERED && !found; i++) {
        if (memory[i].session && strcmp(memory[i].peer, peer) == 0) {
            found = memory[i].session;
            /* TLS 1.3 sessions are for one use. TLS 1.2 ones stay good until the peer forgets. */
            if (SSL_SESSION_get_protocol_version(found) < TLS1_3_VERSION) SSL_SESSION_up_ref(found);
            else memory[i].session = NULL;
        }
    }
    pthread_mutex_unlock(&memory_lock);
    return found;
}

/* OpenSSL calls this when the peer hands out a session. Returning 1 keeps it. */
static int remember(SSL *ssl, SSL_SESSION *session) {
    const ember_tls *t = SSL_get_app_data(ssl);
    /* Before the trust check has passed, the peer is still a stranger. */
    if (!t || !t->peer[0] || t->dead || !SSL_SESSION_is_resumable(session)) return 0;
    if (t->trust == TRUST_CLOUD && SSL_get_verify_result(ssl) != X509_V_OK) return 0;
    pthread_mutex_lock(&memory_lock);
    int slot = 0;
    for (int i = 0; i < REMEMBERED; i++) {
        if (memory[i].session && strcmp(memory[i].peer, t->peer) == 0) { slot = i; break; }
        if (!memory[i].session || (memory[slot].session && memory[i].age < memory[slot].age)) slot = i;
    }
    SSL_SESSION *old = memory[slot].session;
    memcpy(memory[slot].peer, t->peer, sizeof t->peer);
    memory[slot].session = session;
    memory[slot].age = ++memory_clock;
    pthread_mutex_unlock(&memory_lock);
    SSL_SESSION_free(old);
    return 1;
}

static SSL_CTX *cloud_ctx, *device_ctx;
static pthread_once_t cloud_once = PTHREAD_ONCE_INIT, device_once = PTHREAD_ONCE_INIT;

static SSL_CTX *new_ctx(void) {
    /* OpenSSL writes with write(2), so a closed peer would otherwise end the process. */
    signal(SIGPIPE, SIG_IGN);
    SSL_CTX *ctx = SSL_CTX_new(TLS_client_method());
    if (!ctx) return NULL;
    if (!SSL_CTX_set_min_proto_version(ctx, TLS1_2_VERSION)) {
        SSL_CTX_free(ctx);
        return NULL;
    }
    /* RELEASE_BUFFERS gives back the record buffers of idle connections. */
    SSL_CTX_set_mode(ctx, SSL_MODE_ENABLE_PARTIAL_WRITE | SSL_MODE_ACCEPT_MOVING_WRITE_BUFFER |
                              SSL_MODE_RELEASE_BUFFERS);
    SSL_CTX_set_options(ctx, SSL_OP_NO_RENEGOTIATION | SSL_OP_NO_COMPRESSION);
    SSL_CTX_set_session_cache_mode(ctx, SSL_SESS_CACHE_CLIENT | SSL_SESS_CACHE_NO_INTERNAL);
    SSL_CTX_sess_set_new_cb(ctx, remember);
    return ctx;
}

static void init_cloud(void) {
    SSL_CTX *ctx = new_ctx();
    if (!ctx) return;
    if (!SSL_CTX_set_default_verify_paths(ctx)) {
        SSL_CTX_free(ctx);
        return;
    }
    SSL_CTX_set_verify(ctx, SSL_VERIFY_PEER, NULL);
    cloud_ctx = ctx;
}

static void init_device(void) {
    SSL_CTX *ctx = new_ctx();
    if (!ctx) return;
    /* Device certificates have no public issuer. check_trust decides after the handshake. */
    SSL_CTX_set_verify(ctx, SSL_VERIFY_NONE, NULL);
    device_ctx = ctx;
}

/* `host` is the DNS name for cloud trust and is ignored otherwise. `pin` is the SHA-256 of the
 * device's public key, or empty when pairing: read it with ember_tls_peer_key and store it. */
ember_tls *ember_tls_new(int fd, int trust, const char *host, size_t host_len,
                         const unsigned char *pin, size_t pin_len) {
    char name[254];
    if (trust < TRUST_CLOUD || trust > TRUST_LAN) return NULL;
    if (pin_len != 0 && (trust != TRUST_PINNED || pin_len != SHA256_DIGEST_LENGTH)) return NULL;
    if (trust == TRUST_CLOUD) {
        if (host_len == 0 || host_len >= sizeof name || memchr(host, 0, host_len)) return NULL;
        memcpy(name, host, host_len);
        name[host_len] = 0;
        pthread_once(&cloud_once, init_cloud);
    } else {
        pthread_once(&device_once, init_device);
    }
    SSL_CTX *ctx = trust == TRUST_CLOUD ? cloud_ctx : device_ctx;
    if (!ctx) return NULL;

    ember_tls *t = calloc(1, sizeof *t);
    if (!t) return NULL;
    t->trust = trust;
    if (pin_len) {
        memcpy(t->pin, pin, SHA256_DIGEST_LENGTH);
        t->have_pin = 1;
    }
    t->ssl = SSL_new(ctx);
    if (!t->ssl || !SSL_set_fd(t->ssl, fd)) goto fail;
    if (trust == TRUST_CLOUD &&
        (!SSL_set1_dnsname(t->ssl, name) ||!SSL_set_tlsext_host_name(t->ssl, name)))
        goto fail;
    SSL_set_app_data(t->ssl, t);
    if (trust == TRUST_CLOUD) {
        snprintf(t->peer, sizeof t->peer, "c%s", name);
    } else if (t->have_pin) {
        t->peer[0] = 'p';
        for (int i = 0; i < SHA256_DIGEST_LENGTH; i++) snprintf(t->peer + 1 + 2 * i, 3, "%02x", t->pin[i]);
    }
    if (t->peer[0]) {
        SSL_SESSION *before = recall(t->peer);
        if (before) {
            SSL_set_session(t->ssl, before);
            SSL_SESSION_free(before);
        }
    }
    SSL_set_connect_state(t->ssl);
    return t;
fail:
    SSL_free(t->ssl);
    free(t);
    return NULL;
}

static int settle(ember_tls *t, int rc) {
    switch (SSL_get_error(t->ssl, rc)) {
    case SSL_ERROR_WANT_READ: return EMBER_WANT_READ;
    case SSL_ERROR_WANT_WRITE: return EMBER_WANT_WRITE;
    case SSL_ERROR_ZERO_RETURN: return 0;
    default: t->dead = 1; return EMBER_FAILED;
    }
}

static int check_trust(ember_tls *t) {
    X509 *cert = SSL_get1_peer_certificate(t->ssl);
    if (!cert) return 0;
    unsigned char *der = NULL;
    int len = i2d_X509_PUBKEY(X509_get_X509_PUBKEY(cert), &der);
    int ok = len > 0 && SHA256(der, (size_t)len, t->key) != NULL;
    OPENSSL_free(der);
    X509_free(cert);
    if (!ok) return 0;
    if (t->trust == TRUST_CLOUD) return SSL_get_verify_result(t->ssl) == X509_V_OK;
    if (t->have_pin) return memcmp(t->key, t->pin, sizeof t->key) == 0;
    return 1;
}

int ember_tls_handshake(ember_tls *t) {
    if (t->ready) return 0;
    if (t->dead) return EMBER_FAILED;
    ERR_clear_error();
    int rc = SSL_do_handshake(t->ssl);
    if (rc != 1) {
        int why = settle(t, rc);
        if (why == EMBER_WANT_READ || why == EMBER_WANT_WRITE) return why;
        t->dead = 1;
        return SSL_get_verify_result(t->ssl) == X509_V_OK ? EMBER_FAILED : EMBER_UNTRUSTED;
    }
    if (!check_trust(t)) {
        t->dead = 1;
        return EMBER_UNTRUSTED;
    }
    t->ready = 1;
    return 0;
}

int64_t ember_tls_read(ember_tls *t, unsigned char *buf, size_t len) {
    size_t got = 0;
    if (!t->ready || t->dead) return EMBER_NOT_READY;
    if (len == 0) return EMBER_FAILED;
    ERR_clear_error();
    int rc = SSL_read_ex(t->ssl, buf, len, &got);
    return rc == 1 ? (int64_t)got : settle(t, rc);
}

int64_t ember_tls_write(ember_tls *t, const unsigned char *buf, size_t len) {
    size_t put = 0;
    if (!t->ready || t->dead) return EMBER_NOT_READY;
    if (len == 0) return 0;
    ERR_clear_error();
    int rc = SSL_write_ex(t->ssl, buf, len, &put);
    return rc == 1 ? (int64_t)put : settle(t, rc);
}

/* Whether this connection picked up an earlier session. For tests and measurements. */
int ember_tls_resumed(const ember_tls *t) { return t->ready && SSL_session_reused(t->ssl); }

/* Bytes already decrypted. Poll will not report these, so read them before waiting. */
size_t ember_tls_pending(const ember_tls *t) { return (size_t)SSL_pending(t->ssl); }

/* Copies the 32-byte SHA-256 of the peer's public key. Returns 0 before the trust check passes. */
int ember_tls_peer_key(const ember_tls *t, unsigned char *out, size_t len) {
    if (!t->ready || len != sizeof t->key) return 0;
    memcpy(out, t->key, sizeof t->key);
    return 1;
}

void ember_tls_free(ember_tls *t) {
    if (!t) return;
    if (t->ready && !t->dead) {
        ERR_clear_error();
        SSL_shutdown(t->ssl);
    }
    SSL_free(t->ssl);
    free(t);
}
