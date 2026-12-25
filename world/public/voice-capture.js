// Average microphone samples into 60 ms mono PCM frames. Output remains silent.
class VoiceCapture extends AudioWorkletProcessor {
  phase = 0;
  sum = 0;
  count = 0;
  frame = new Int16Array(720);
  index = 0;
  process(inputs) {
    const channel = inputs[0]?.[0];
    if (!channel) return true;
    for (const sample of channel) {
      this.sum += sample;
      this.count++;
      this.phase += 12000;
      if (this.phase < sampleRate) continue;
      this.phase -= sampleRate;
      this.frame[this.index++] = 32767 * Math.max(-1, Math.min(1, this.sum / this.count));
      this.sum = this.count = 0;
      if (this.index === this.frame.length) {
        this.port.postMessage(this.frame.buffer, [this.frame.buffer]);
        this.frame = new Int16Array(720);
        this.index = 0;
      }
    }
    return true;
  }
}
registerProcessor('voice-capture', VoiceCapture);
