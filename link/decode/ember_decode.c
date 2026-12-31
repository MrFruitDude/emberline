/* Turns compressed sound into plain sound, in a process that can do nothing else.
 *
 * Sound from the internet is untrusted, and decoders are large. So this runs in a child process,
 * which locks itself in before it looks at the first byte: from then on the kernel refuses to open
 * files, use the network, start programs or make memory executable. A crash ends one stream only.
 *
 * FFmpeg's libraries do the decoding: they alone cover MP3, AAC with its HE variants, Vorbis, Opus
 * and FLAC together with the containers these come in. They are loaded here and not when Emberline
 * starts, so they take no memory while nothing plays. */
#define _GNU_SOURCE
#include <dlfcn.h>
#include <errno.h>
#include <fcntl.h>
#include <libavcodec/avcodec.h>
#include <libavformat/avformat.h>
#include <libavutil/channel_layout.h>
#include <libavutil/opt.h>
#include <libswresample/swresample.h>
#include <linux/audit.h>
#include <linux/filter.h>
#include <linux/seccomp.h>
#include <stddef.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>
#include <sys/mman.h>
#include <sys/prctl.h>
#include <sys/resource.h>
#include <sys/syscall.h>
#include <unistd.h>

/* What the parent reads: one byte of kind, four bytes of length (little endian), then the content. */
enum { SOUND = 1, TITLE = 2, LENGTH_MS = 3 };
/* Exit codes. 0 is the proper end of the sound. */
enum { E_OK = 0, E_LIBRARY = 10, E_LOCK = 11, E_OPEN = 12, E_NO_SOUND = 13, E_BROKEN = 14, E_GONE = 15 };

enum { PIECE = 16384, HEAD = 5, IO_SIZE = 16384, MOST_FAILURES = 200 };

#define FORMATS "mp3,aac,ogg,flac,mpegts,mov,wav"
static const enum AVCodecID known[] = {
    AV_CODEC_ID_MP3, AV_CODEC_ID_MP2, AV_CODEC_ID_AAC, AV_CODEC_ID_VORBIS, AV_CODEC_ID_OPUS, AV_CODEC_ID_FLAC,
    AV_CODEC_ID_ALAC, AV_CODEC_ID_PCM_S16LE, AV_CODEC_ID_PCM_S24LE, AV_CODEC_ID_PCM_F32LE,
};
#define CODECS "mp3float,mp3,mp2float,mp2,aac,vorbis,opus,flac,alac,pcm_s16le,pcm_s24le,pcm_f32le"

#define FORMAT_CALLS(X) \
    X(avformat_alloc_context) X(avformat_open_input) X(avformat_find_stream_info) X(av_find_best_stream) \
    X(av_read_frame) X(avio_alloc_context) X(av_seek_frame)
#define CODEC_CALLS(X) \
    X(avcodec_find_decoder) X(avcodec_alloc_context3) X(avcodec_parameters_to_context) X(avcodec_open2) \
    X(avcodec_send_packet) X(avcodec_receive_frame) X(av_packet_alloc) X(av_packet_unref)
#define UTIL_CALLS(X) \
    X(av_frame_alloc) X(av_malloc) X(av_dict_get) X(av_dict_set) X(av_log_set_level) X(av_channel_layout_default) \
    X(av_channel_layout_compare) X(av_channel_layout_copy) X(av_rescale_q)
#define RESAMPLE_CALLS(X) X(swr_alloc_set_opts2) X(swr_init) X(swr_convert) X(swr_free)

#define DECLARE(name) static __typeof__(&name) p_##name;
FORMAT_CALLS(DECLARE) CODEC_CALLS(DECLARE) UTIL_CALLS(DECLARE) RESAMPLE_CALLS(DECLARE)

#define TEXT2(x) #x
#define TEXT(x) TEXT2(x)
/* The versions this was compiled for. Another one may lay out its data differently. */
#define LIBRARY(name, major) "lib" name ".so." TEXT(major)

static int load(void) {
    void *format = dlopen(LIBRARY("avformat", LIBAVFORMAT_VERSION_MAJOR), RTLD_LAZY | RTLD_LOCAL);
    void *codec = dlopen(LIBRARY("avcodec", LIBAVCODEC_VERSION_MAJOR), RTLD_LAZY | RTLD_LOCAL);
    void *util = dlopen(LIBRARY("avutil", LIBAVUTIL_VERSION_MAJOR), RTLD_LAZY | RTLD_LOCAL);
    void *resample = dlopen(LIBRARY("swresample", LIBSWRESAMPLE_VERSION_MAJOR), RTLD_LAZY | RTLD_LOCAL);
    if (!format || !codec || !util || !resample) return 0;
#define FROM(library, name) if (!(p_##name = (__typeof__(&name))dlsym(library, #name))) return 0;
#define F(name) FROM(format, name)
#define C(name) FROM(codec, name)
#define U(name) FROM(util, name)
#define R(name) FROM(resample, name)
    FORMAT_CALLS(F) CODEC_CALLS(C) UTIL_CALLS(U) RESAMPLE_CALLS(R)
    return 1;
}

#if defined(__x86_64__)
#define THIS_MACHINE AUDIT_ARCH_X86_64
#elif defined(__aarch64__)
#define THIS_MACHINE AUDIT_ARCH_AARCH64
#else
#error "say which machine this is, so the lock can check it"
#endif

#define LOAD(field) BPF_STMT(BPF_LD | BPF_W | BPF_ABS, offsetof(struct seccomp_data, field))
#define ALLOW BPF_STMT(BPF_RET | BPF_K, SECCOMP_RET_ALLOW)
#define REFUSE BPF_STMT(BPF_RET | BPF_K, SECCOMP_RET_ERRNO | EPERM)
#define ON(call) BPF_JUMP(BPF_JMP | BPF_JEQ | BPF_K, __NR_##call, 0, 1), ALLOW
/* Memory, but never memory that can run as a program. */
#define ON_MEMORY(call) \
    BPF_JUMP(BPF_JMP | BPF_JEQ | BPF_K, __NR_##call, 0, 4), LOAD(args[2]), \
    BPF_JUMP(BPF_JMP | BPF_JSET | BPF_K, PROT_EXEC, 0, 1), REFUSE, ALLOW

/* Leaves only what decoding needs. There is no way back. */
static int lock_in(void) {
    static struct sock_filter rules[] = {
        LOAD(arch),
        BPF_JUMP(BPF_JMP | BPF_JEQ | BPF_K, THIS_MACHINE, 1, 0),
        BPF_STMT(BPF_RET | BPF_K, SECCOMP_RET_KILL_PROCESS),
        LOAD(nr),
        ON(read), ON(lseek), ON(munmap), ON(mremap), ON(brk), ON(madvise), ON(futex),
        ON(exit), ON(exit_group), ON(rt_sigreturn), ON(clock_gettime), ON(getrandom),
        ON_MEMORY(mmap), ON_MEMORY(mprotect),
        /* Written to the parent and nowhere else. */
        BPF_JUMP(BPF_JMP | BPF_JEQ | BPF_K, __NR_write, 0, 3), LOAD(args[0]),
        BPF_JUMP(BPF_JMP | BPF_JEQ | BPF_K, STDOUT_FILENO, 0, 1), ALLOW,
        REFUSE,
    };
    const struct sock_fprog program = { sizeof rules / sizeof *rules, rules };
    const struct rlimit memory = { 512u << 20, 512u << 20 }, none = { 0, 0 };
    if (setrlimit(RLIMIT_AS, &memory) || setrlimit(RLIMIT_CORE, &none)) return 0;
    if (prctl(PR_SET_NO_NEW_PRIVS, 1, 0, 0, 0)) return 0;
    return prctl(PR_SET_SECCOMP, SECCOMP_MODE_FILTER, &program) == 0;
}

static unsigned char out[HEAD + PIECE];
static size_t filled = HEAD;

static void send_all(const unsigned char *data, size_t len) {
    while (len > 0) {
        ssize_t n = write(STDOUT_FILENO, data, len);
        if (n < 0 && errno == EINTR) continue;
        if (n <= 0) _exit(E_GONE);
        data += n;
        len -= (size_t)n;
    }
}

static void put_head(unsigned char *at, int kind, size_t len) {
    at[0] = (unsigned char)kind;
    for (int i = 0; i < 4; i++) at[1 + i] = (unsigned char)(len >> (8 * i));
}

static void send_sound(void) {
    if (filled == HEAD) return;
    put_head(out, SOUND, filled - HEAD);
    send_all(out, filled);
    filled = HEAD;
}

static void send_note(int kind, const unsigned char *data, size_t len) {
    unsigned char head[HEAD];
    send_sound();
    put_head(head, kind, len);
    send_all(head, HEAD);
    send_all(data, len);
}

/* Artist and title with a zero byte between them, if either is known. */
static void send_title(const AVDictionary *a, const AVDictionary *b) {
    unsigned char text[1024];
    size_t len = 0;
    int found = 0;
    static const char *const names[] = { "artist", "title" };
    for (int i = 0; i < 2; i++) {
        const AVDictionaryEntry *e = p_av_dict_get(a, names[i], NULL, 0);
        if (!e && b) e = p_av_dict_get(b, names[i], NULL, 0);
        size_t n = e ? strnlen(e->value, 500) : 0;
        if (n) memcpy(text + len, e->value, n);
        len += n;
        found |= n > 0;
        if (i == 0) text[len++] = 0;
    }
    if (found) send_note(TITLE, text, len);
}

static int read_some(void *from, uint8_t *into, int len) {
    for (;;) {
        ssize_t n = read(*(int *)from, into, (size_t)len);
        if (n < 0 && errno == EINTR) continue;
        return n > 0 ? (int)n : AVERROR_EOF;
    }
}

static int64_t file_size;

static int64_t move_to(void *from, int64_t at, int whence) {
    if (whence & AVSEEK_SIZE) return file_size;
    return lseek(*(int *)from, at, whence & 3);
}

static struct SwrContext *resampler;
static AVChannelLayout stereo, was_layout;
static int was_rate, was_format = -1, rate;

/* Streams may change their format on the way. Returns 0 if this one cannot be played. */
static int prepare(const AVFrame *f) {
    if (resampler && was_rate == f->sample_rate && was_format == f->format &&
        p_av_channel_layout_compare(&was_layout, &f->ch_layout) == 0) return 1;
    if (f->sample_rate < 4000 || f->sample_rate > 400000 || f->ch_layout.nb_channels < 1 || f->ch_layout.nb_channels > 16) return 0;
    p_swr_free(&resampler);
    AVChannelLayout from = { 0 };
    if (f->ch_layout.order == AV_CHANNEL_ORDER_UNSPEC) p_av_channel_layout_default(&from, f->ch_layout.nb_channels);
    else if (p_av_channel_layout_copy(&from, &f->ch_layout) < 0) return 0;
    if (p_swr_alloc_set_opts2(&resampler, &stereo, AV_SAMPLE_FMT_S16, rate, &from, f->format, f->sample_rate, 0, NULL) < 0) return 0;
    if (p_swr_init(resampler) < 0) return 0;
    if (p_av_channel_layout_copy(&was_layout, &f->ch_layout) < 0) return 0;
    was_rate = f->sample_rate;
    was_format = f->format;
    return 1;
}

/* Converts `f` and collects the result. With NULL, collects the last samples the resampler holds. */
static void convert(const AVFrame *f) {
    static const uint8_t *nothing[AV_NUM_DATA_POINTERS];
    for (int round = 0;; round++) {
        if (HEAD + PIECE - filled < 4) send_sound();
        int space = (int)((HEAD + PIECE - filled) / 4);
        uint8_t *to[1] = { out + filled };
        /* What did not fit waits inside the resampler and comes with the next round. */
        const uint8_t **in = !f ? NULL : round ? nothing : (const uint8_t **)f->extended_data;
        int got = p_swr_convert(resampler, to, space, in, f && !round ? f->nb_samples : 0);
        if (got <= 0) return;
        filled += (size_t)got * 4;
        if (got < space) return;
    }
}

static int is_known(enum AVCodecID id) {
    for (size_t i = 0; i < sizeof known / sizeof *known; i++) if (known[i] == id) return 1;
    return 0;
}

/* Decodes the file at `path`, or standard input if it is empty, to 16-bit stereo at `want_rate` on
 * standard output, starting `from_ms` into the sound. Never returns. */
void ember_decode(const char *path, size_t path_len, int64_t from_ms, int32_t want_rate) {
    static int source = STDIN_FILENO;
    rate = want_rate;
    if (path_len > 0) {
        char name[4096];
        if (path_len >= sizeof name || memchr(path, 0, path_len)) _exit(E_OPEN);
        memcpy(name, path, path_len);
        name[path_len] = 0;
        source = open(name, O_RDONLY | O_CLOEXEC | O_NOCTTY | O_NONBLOCK);
        file_size = source < 0 ? -1 : lseek(source, 0, SEEK_END);
        if (file_size < 0 || lseek(source, 0, SEEK_SET) != 0) _exit(E_OPEN);
    }
    if (!load()) _exit(E_LIBRARY);
    if (!lock_in()) _exit(E_LOCK);

    p_av_log_set_level(AV_LOG_QUIET);
    p_av_channel_layout_default(&stereo, 2);
    AVFormatContext *c = p_avformat_alloc_context();
    uint8_t *room = p_av_malloc(IO_SIZE);
    AVIOContext *io = room ? p_avio_alloc_context(room, IO_SIZE, 0, &source, read_some, NULL, path_len ? move_to : NULL) : NULL;
    if (!c || !io) _exit(E_BROKEN);
    c->pb = io;
    c->flags |= AVFMT_FLAG_CUSTOM_IO;
    /* Enough to recognise a stream, and little enough to start soon. */
    c->probesize = path_len ? 1 << 20 : 1 << 17;
    c->max_analyze_duration = 2 * AV_TIME_BASE;
    AVDictionary *options = NULL;
    p_av_dict_set(&options, "format_whitelist", FORMATS, 0);
    p_av_dict_set(&options, "codec_whitelist", CODECS, 0);
    p_av_dict_set(&options, "protocol_whitelist", "none", 0);
    if (p_avformat_open_input(&c, "", NULL, &options) < 0) _exit(E_NO_SOUND);
    int index = p_av_find_best_stream(c, AVMEDIA_TYPE_AUDIO, -1, -1, NULL, 0);
    /* Ogg and FLAC say all that is needed in their first bytes. For the others, this decodes some
     * of the stream, which at a low bitrate takes seconds to arrive. */
    if (path_len || index < 0 || c->streams[index]->codecpar->sample_rate < 1 || c->streams[index]->codecpar->ch_layout.nb_channels < 1) {
        if (p_avformat_find_stream_info(c, NULL) < 0) _exit(E_NO_SOUND);
        index = p_av_find_best_stream(c, AVMEDIA_TYPE_AUDIO, -1, -1, NULL, 0);
    }
    if (index < 0) _exit(E_NO_SOUND);
    AVStream *stream = c->streams[index];
    if (!is_known(stream->codecpar->codec_id)) _exit(E_NO_SOUND);
    for (unsigned i = 0; i < c->nb_streams; i++) if ((int)i != index) c->streams[i]->discard = AVDISCARD_ALL;

    const AVCodec *codec = p_avcodec_find_decoder(stream->codecpar->codec_id);
    AVCodecContext *decoder = codec ? p_avcodec_alloc_context3(codec) : NULL;
    if (!decoder || p_avcodec_parameters_to_context(decoder, stream->codecpar) < 0) _exit(E_NO_SOUND);
    decoder->thread_count = 1;
    decoder->pkt_timebase = stream->time_base;
    if (p_avcodec_open2(decoder, codec, NULL) < 0) _exit(E_NO_SOUND);

    if (path_len && c->duration > 0) {
        unsigned char ms[8];
        for (int i = 0; i < 8; i++) ms[i] = (unsigned char)((uint64_t)(c->duration / 1000) >> (8 * i));
        send_note(LENGTH_MS, ms, sizeof ms);
    }
    send_title(c->metadata, stream->metadata);
    int64_t skip_to = AV_NOPTS_VALUE;
    if (path_len && from_ms > 0) {
        int64_t start = c->start_time == AV_NOPTS_VALUE ? 0 : c->start_time;
        skip_to = p_av_rescale_q(start + from_ms * 1000, AV_TIME_BASE_Q, stream->time_base);
        if (p_av_seek_frame(c, index, skip_to, AVSEEK_FLAG_BACKWARD) < 0) skip_to = AV_NOPTS_VALUE;
    }

    AVPacket *packet = p_av_packet_alloc();
    AVFrame *frame = p_av_frame_alloc();
    if (!packet || !frame) _exit(E_BROKEN);
    int failures = 0, played = 0;
    for (int ended = 0; !ended;) {
        int got = p_av_read_frame(c, packet);
        if (got == AVERROR(EAGAIN)) continue;
        ended = got < 0;
        if (!ended && packet->stream_index != index) {
            p_av_packet_unref(packet);
            continue;
        }
        if (stream->event_flags & AVSTREAM_EVENT_FLAG_METADATA_UPDATED) {
            stream->event_flags &= ~AVSTREAM_EVENT_FLAG_METADATA_UPDATED;
            if (played) send_title(stream->metadata, NULL);
        }
        int sent = p_avcodec_send_packet(decoder, ended ? NULL : packet);
        if (!ended) p_av_packet_unref(packet);
        /* Radio drops bytes now and then. Only a stream that makes no sense at all is given up. */
        if (sent < 0 && !ended && ++failures > MOST_FAILURES) _exit(E_BROKEN);
        while (p_avcodec_receive_frame(decoder, frame) >= 0) {
            failures = 0;
            if (skip_to != AV_NOPTS_VALUE && frame->pts != AV_NOPTS_VALUE && frame->pts < skip_to) continue;
            skip_to = AV_NOPTS_VALUE;
            if (!prepare(frame)) _exit(E_BROKEN);
            convert(frame);
            played = 1;
        }
    }
    if (resampler) convert(NULL);
    send_sound();
    _exit(played ? E_OK : E_NO_SOUND);
}
