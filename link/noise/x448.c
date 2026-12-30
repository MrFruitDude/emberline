/* X448 (RFC 7748) through the system's OpenSSL. Every key and result is 56 bytes. */
#include <openssl/evp.h>
#include <stddef.h>

enum { LEN = 56 };

/* Writes the public key for a private key. Returns 1 on success. */
int ember_x448_public(const unsigned char *priv, size_t priv_len, unsigned char *out, size_t out_len) {
    size_t n = LEN;
    if (priv_len != LEN || out_len != LEN) return 0;
    EVP_PKEY *k = EVP_PKEY_new_raw_private_key(EVP_PKEY_X448, NULL, priv, LEN);
    int ok = k && EVP_PKEY_get_raw_public_key(k, out, &n) == 1 && n == LEN;
    EVP_PKEY_free(k);
    return ok;
}

/* Writes the shared secret. Returns 0 for a bad key, including one that gives an all-zero secret. */
int ember_x448_shared(const unsigned char *priv, size_t priv_len, const unsigned char *peer,
                      size_t peer_len, unsigned char *out, size_t out_len) {
    size_t n = LEN;
    int ok = 0;
    if (priv_len != LEN || peer_len != LEN || out_len != LEN) return 0;
    EVP_PKEY *k = EVP_PKEY_new_raw_private_key(EVP_PKEY_X448, NULL, priv, LEN);
    EVP_PKEY *p = EVP_PKEY_new_raw_public_key(EVP_PKEY_X448, NULL, peer, LEN);
    EVP_PKEY_CTX *c = k ? EVP_PKEY_CTX_new(k, NULL) : NULL;
    if (p && c && EVP_PKEY_derive_init(c) == 1 && EVP_PKEY_derive_set_peer(c, p) == 1)
        ok = EVP_PKEY_derive(c, out, &n) == 1 && n == LEN;
    EVP_PKEY_CTX_free(c);
    EVP_PKEY_free(p);
    EVP_PKEY_free(k);
    return ok;
}
