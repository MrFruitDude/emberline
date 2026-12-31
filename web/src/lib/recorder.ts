/** The phone's microphone as raw samples. Nothing is kept until `keep`, and nothing leaves the page
 * by itself. */

/** The server takes 110 seconds and 10.6 MB at most. */
const MOST_BYTES = 10_500_000;
const MOST_SECONDS = 109;

export class MicrophoneError extends Error {}

export class Recorder {
  private kept: Float32Array[] = [];
  private size = 0;
  private keeping = false;
  private flushed: (() => void) | null = null;
  private lock: { release: () => Promise<void> } | null = null;

  private constructor(
    private readonly stream: MediaStream,
    private readonly audio: AudioContext,
    private readonly node: AudioWorkletNode
  ) {
    node.port.onmessage = (e: MessageEvent<Float32Array | null>) => {
      if (e.data === null) return this.flushed?.();
      const most = Math.min(MOST_BYTES / 2, MOST_SECONDS * audio.sampleRate);
      if (!this.keeping || this.size + e.data.length > most) return;
      this.kept.push(e.data);
      this.size += e.data.length;
    };
  }

  /** Asks for the microphone. Call it from a touch, or the browser may refuse. */
  static async open(): Promise<Recorder> {
    if (!navigator.mediaDevices?.getUserMedia || !window.isSecureContext) {
      throw new MicrophoneError('The microphone only works on the secure address of this page, which begins with https.');
    }
    let audio = new AudioContext();
    if (audio.sampleRate > 48000) {
      void audio.close();
      audio = new AudioContext({ sampleRate: 48000 });
    }
    let stream: MediaStream | null = null;
    try {
      // Phones clean up speech by removing exactly the sound that is looked for here.
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 },
      });
      await audio.audioWorklet.addModule('/microphone.js');
      const node = new AudioWorkletNode(audio, 'microphone', { channelCount: 1, channelCountMode: 'explicit' });
      audio.createMediaStreamSource(stream).connect(node);
      // It gives out silence. Some browsers only run what leads to the loudspeaker.
      node.connect(audio.destination);
      await audio.resume();
      const recorder = new Recorder(stream, audio, node);
      recorder.lock = await navigator.wakeLock?.request('screen').catch(() => null);
      return recorder;
    } catch (e) {
      stream?.getTracks().forEach((t) => t.stop());
      void audio.close();
      const name = (e as Error).name;
      throw new MicrophoneError(
        name === 'NotAllowedError'
          ? 'This page may not use the microphone. Allow it in your browser\u2019s settings, then try again.'
          : name === 'NotFoundError'
            ? 'This device has no microphone. Open the page on your phone.'
            : 'The microphone could not be opened. Close other apps that use it, then try again.'
      );
    }
  }

  /** Whether the phone changes the sound although it was asked not to. */
  get meddles(): boolean {
    const now = this.stream.getAudioTracks()[0]?.getSettings();
    return [now?.autoGainControl, now?.noiseSuppression, now?.echoCancellation].some((on) => on === true);
  }

  /** Begins afresh. What was kept before is dropped. */
  keep() {
    this.kept = [];
    this.size = 0;
    this.keeping = true;
  }

  /** Closes the microphone and gives what was kept, as 16-bit samples. */
  async finish() {
    const sound = await this.take();
    this.close();
    return sound;
  }

  /** Gives what was kept and stops keeping. The microphone stays open for another take. */
  async take(): Promise<{ rate: number; pcm: Int16Array<ArrayBuffer> }> {
    await Promise.race([
      new Promise<void>((done) => {
        this.flushed = done;
        this.node.port.postMessage('flush');
      }),
      new Promise((done) => setTimeout(done, 500)),
    ]);
    this.keeping = false;
    const pcm = new Int16Array(this.size);
    let at = 0;
    for (const block of this.kept) for (const s of block) pcm[at++] = Math.max(-1, Math.min(1, s)) * 32767;
    this.kept = [];
    return { rate: Math.round(this.audio.sampleRate), pcm };
  }

  /** Safe to call at any time, also twice. */
  close() {
    this.keeping = false;
    this.stream.getTracks().forEach((t) => t.stop());
    this.node.disconnect();
    if (this.audio.state !== 'closed') void this.audio.close();
    void this.lock?.release();
    this.lock = null;
  }
}
