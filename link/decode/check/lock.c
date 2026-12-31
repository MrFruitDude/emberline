/* Proves that the lock holds. Build and run by hand:
 *   cc -std=c17 -o /tmp/lock link/decode/check/lock.c && /tmp/lock */
#include "../ember_decode.c"
#include <stdio.h>
#include <sys/socket.h>

int main(void) {
    static char said[512];
    int spare = open("/dev/null", O_WRONLY);
    if (spare < 0 || !lock_in()) return 1;
    void *plain = mmap(NULL, 4096, PROT_READ | PROT_WRITE, MAP_PRIVATE | MAP_ANONYMOUS, -1, 0);
    int bad = 0;
#define REFUSED(what) do { errno = 0; bad |= !((long)(what) == -1 && errno == EPERM); } while (0)
    REFUSED(open("/etc/passwd", O_RDONLY));
    REFUSED(socket(AF_INET, SOCK_STREAM, 0));
    REFUSED(fork());
    REFUSED(execl("/bin/true", "true", NULL));
    REFUSED(unlink("/tmp/ember-nothing"));
    REFUSED(write(spare, "x", 1));
    REFUSED(mmap(NULL, 4096, PROT_READ | PROT_EXEC, MAP_PRIVATE | MAP_ANONYMOUS, -1, 0));
    REFUSED(mprotect(plain, 4096, PROT_READ | PROT_EXEC));
    REFUSED(prctl(PR_SET_DUMPABLE, 1, 0, 0, 0));
    int len = snprintf(said, sizeof said, bad || plain == MAP_FAILED ? "the lock leaks\n" : "the lock holds\n");
    send_all((unsigned char *)said, (size_t)len);
    _exit(bad);
}
