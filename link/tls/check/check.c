/* Runs ember_tls.c against real peers. Usage: check HUE_HOST [CAST_HOST:PORT]
 * Prints outcomes only, never device identifiers. Exits 1 if any expectation fails. */
#define _DEFAULT_SOURCE
#include <netdb.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>
#include <sys/socket.h>
#include <sys/time.h>
#include <unistd.h>

typedef struct ember_tls ember_tls;
ember_tls *ember_tls_new(int, int, const char *, size_t, const unsigned char *, size_t);
int ember_tls_handshake(ember_tls *);
int64_t ember_tls_read(ember_tls *, unsigned char *, size_t);
int64_t ember_tls_write(ember_tls *, const unsigned char *, size_t);
int ember_tls_peer_key(const ember_tls *, unsigned char *, size_t);
int ember_tls_resumed(const ember_tls *);
void ember_tls_free(ember_tls *);

enum { CLOUD, PINNED, LAN };
static int failures;

static int dial(const char *host, const char *port) {
    struct addrinfo hint = {.ai_socktype = SOCK_STREAM}, *all, *a;
    struct timeval limit = {.tv_sec = 8};
    int fd = -1;
    if (getaddrinfo(host, port, &hint, &all)) return -1;
    for (a = all; a; a = a->ai_next) {
        fd = socket(a->ai_family, a->ai_socktype, 0);
        if (fd < 0) continue;
        setsockopt(fd, SOL_SOCKET, SO_RCVTIMEO, &limit, sizeof limit);
        setsockopt(fd, SOL_SOCKET, SO_SNDTIMEO, &limit, sizeof limit);
        if (!connect(fd, a->ai_addr, a->ai_addrlen)) break;
        close(fd);
        fd = -1;
    }
    freeaddrinfo(all);
    return fd;
}

static void expect(const char *what, int got, int want) {
    printf("%s  %s (got %d, want %d)\n", got == want ? "ok  " : "FAIL", what, got, want);
    if (got != want) failures++;
}

/* Handshakes and, when `path` is set, sends one GET and prints only the status line. */
static void run(const char *what, const char *host, const char *port, int trust,
                const unsigned char *pin, int want, const char *path, unsigned char *key) {
    int fd = dial(host, port);
    if (fd < 0) {
        printf("FAIL  %s (could not connect)\n", what);
        failures++;
        return;
    }
    ember_tls *t = ember_tls_new(fd, trust, host, strlen(host), pin, pin ? 32 : 0);
    int rc = t ? ember_tls_handshake(t) : -99;
    expect(what, rc, want);
    if (t && rc) {
        expect("      refused link carries no data", (int)ember_tls_write(t, (unsigned char *)"x", 1), -5);
    } else if (t) {
        if (key && !ember_tls_peer_key(t, key, 32)) failures++;
        printf("              %s\n", ember_tls_resumed(t) ? "picked up an earlier session" : "full handshake");
        if (path) {
            char req[512], reply[1024] = {0};
            int n = snprintf(req, sizeof req, "GET %s HTTP/1.1\r\nHost: %s\r\nConnection: close\r\n\r\n", path, host);
            int64_t put = ember_tls_write(t, (unsigned char *)req, (size_t)n);
            int64_t got = ember_tls_read(t, (unsigned char *)reply, sizeof reply - 1);
            printf("%s        reply: %.*s\n", put == n && got > 0 ? "ok  " : "FAIL", (int)strcspn(reply, "\r\n"), reply);
            if (put != n || got <= 0) failures++;
        }
    }
    ember_tls_free(t);
    close(fd);
}

int main(int argc, char **argv) {
    if (argc < 2) return 2;
    unsigned char key[32] = {0}, wrong[32] = {0};

    run("Hilo, normal checks", "api.hiloenergie.com", "443", CLOUD, NULL, 0, "/", NULL);
    run("Weather, normal checks", "api.met.no", "443", CLOUD, NULL, 0, "/", NULL);
    run("Hilo readings", "platform.hiloenergie.com", "443", CLOUD, NULL, 0, "/", NULL);
    run("Hilo readings again", "platform.hiloenergie.com", "443", CLOUD, NULL, 0, "/", NULL);
    run("Hilo readings a third time", "platform.hiloenergie.com", "443", CLOUD, NULL, 0, "/", NULL);
    run("Hilo again", "api.hiloenergie.com", "443", CLOUD, NULL, 0, "/", NULL);
    run("Weather again", "api.met.no", "443", CLOUD, NULL, 0, "/", NULL);
    run("wrong hostname is refused", "wrong.host.badssl.com", "443", CLOUD, NULL, -4, NULL, NULL);
    run("expired is refused", "expired.badssl.com", "443", CLOUD, NULL, -4, NULL, NULL);
    run("self-signed is refused", "self-signed.badssl.com", "443", CLOUD, NULL, -4, NULL, NULL);
    run("Hue bridge is refused as a cloud host", argv[1], "443", CLOUD, NULL, -4, NULL, NULL);

    run("Hue bridge, pairing", argv[1], "443", PINNED, NULL, 0, "/api/0/config", key);
    run("Hue bridge, remembered key", argv[1], "443", PINNED, key, 0, NULL, NULL);
    run("Hue bridge, remembered key again", argv[1], "443", PINNED, key, 0, "/api/0/config", NULL);
    run("Hue bridge, remembered key a third time", argv[1], "443", PINNED, key, 0, "/api/0/config", NULL);
    run("Hue bridge, different key is refused", argv[1], "443", PINNED, wrong, -4, NULL, NULL);

    if (argc > 2) {
        char *port = strrchr(argv[2], ':');
        if (!port) return 2;
        *port++ = 0;
        run("Cast device on the LAN", argv[2], port, LAN, NULL, 0, NULL, NULL);
    }
    printf("%d failed\n", failures);
    return failures ? 1 : 0;
}
