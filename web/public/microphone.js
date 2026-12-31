// Hands over plain samples from the microphone, without gaps. It runs beside the page, on the
// browser's audio thread, and has to be a file of its own.
class Microphone extends AudioWorkletProcessor {
  constructor() {
    super();
    this.block = new Float32Array(4096);
    this.at = 0;
    this.port.onmessage = () => {
      if (this.at) this.port.postMessage(this.block.slice(0, this.at));
      this.at = 0;
      this.port.postMessage(null);
    };
  }
  process([input]) {
    const samples = input[0];
    if (samples) {
      for (const s of samples) {
        this.block[this.at++] = s;
        if (this.at === this.block.length) {
          this.port.postMessage(this.block.slice());
          this.at = 0;
        }
      }
    }
    return true;
  }
}
registerProcessor('microphone', Microphone);
