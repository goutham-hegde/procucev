// Runs on the audio thread: downsamples the microphone to 16 kHz 16-bit mono
// and posts it in chunks of 100 ms.
const TARGET_RATE = 16000
const CHUNK_SAMPLES = TARGET_RATE / 10

class PcmWorklet extends AudioWorkletProcessor {
  constructor() {
    super()
    this.ratio = sampleRate / TARGET_RATE
    this.chunk = new Int16Array(CHUNK_SAMPLES)
    this.length = 0
    this.sum = 0
    this.count = 0
    this.position = 0
    this.port.onmessage = () => {
      this.flush()
      this.port.postMessage('flushed')
    }
  }

  process(inputs) {
    const input = inputs[0][0]
    if (!input) return true
    for (const sample of input) {
      // average the input samples that fall into one output sample
      this.sum += sample
      this.count++
      this.position++
      if (this.position >= this.ratio) {
        this.position -= this.ratio
        const value = Math.max(-1, Math.min(1, this.sum / this.count))
        this.chunk[this.length++] = value * 0x7fff
        this.sum = 0
        this.count = 0
        if (this.length === CHUNK_SAMPLES) this.flush()
      }
    }
    return true
  }

  flush() {
    if (this.length === 0) return
    const buffer = this.chunk.slice(0, this.length).buffer
    this.port.postMessage(buffer, [buffer])
    this.length = 0
  }
}

registerProcessor('pcm-worklet', PcmWorklet)
