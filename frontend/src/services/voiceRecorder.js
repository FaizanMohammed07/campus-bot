/**
 * VoiceRecorder
 *
 * Wraps MediaRecorder to produce webm/opus chunks, streaming each one to
 * the server as it's cut (timeslice = 250ms). Also exposes a live amplitude
 * reading so the UI mic button can pulse in response to the user's voice.
 *
 * Call order:
 *   const rec = new VoiceRecorder({ onChunk, onAmplitude });
 *   await rec.start();   // asks for mic permission
 *   ...user speaks...
 *   await rec.stop();    // flushes final chunk, releases mic
 */

export class VoiceRecorder {
  constructor({ onChunk, onAmplitude, onStart, onStop, timeslice = 250 } = {}) {
    this.onChunk = onChunk;
    this.onAmplitude = onAmplitude;
    this.onStart = onStart;
    this.onStop = onStop;
    this.timeslice = timeslice;
    this.stream = null;
    this.recorder = null;
    this.audioCtx = null;
    this.analyser = null;
    this.rafId = null;
    this.mimeType = null;
  }

  static isSupported() {
    return (
      typeof navigator !== 'undefined' &&
      navigator.mediaDevices?.getUserMedia &&
      typeof MediaRecorder !== 'undefined'
    );
  }

  _pickMime() {
    const candidates = [
      'audio/webm;codecs=opus',
      'audio/webm',
      'audio/ogg;codecs=opus',
      'audio/mp4',
    ];
    for (const m of candidates) {
      if (MediaRecorder.isTypeSupported(m)) return m;
    }
    return '';
  }

  async start() {
    if (this.recorder) return;

    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        channelCount: 1,
        sampleRate: 16000,
      },
    });

    this.mimeType = this._pickMime();
    this.recorder = new MediaRecorder(
      this.stream,
      this.mimeType ? { mimeType: this.mimeType, audioBitsPerSecond: 32000 } : {}
    );

    this.recorder.ondataavailable = async (e) => {
      if (e.data && e.data.size > 0) {
        // Convert Blob → ArrayBuffer → emit
        const buf = await e.data.arrayBuffer();
        this.onChunk?.(buf);
      }
    };

    this.recorder.onstart = () => this.onStart?.({ mimeType: this.mimeType });
    this.recorder.onstop = () => this.onStop?.();
    this.recorder.start(this.timeslice);

    this._attachAnalyser();
  }

  _attachAnalyser() {
    if (!this.onAmplitude || !this.stream) return;
    try {
      this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const source = this.audioCtx.createMediaStreamSource(this.stream);
      this.analyser = this.audioCtx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.7;
      source.connect(this.analyser);

      const data = new Uint8Array(this.analyser.frequencyBinCount);
      const tick = () => {
        if (!this.analyser) return;
        this.analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i];
        const avg = sum / data.length / 255;
        this.onAmplitude?.(avg);
        this.rafId = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      // Analyser is optional — mic still works without amplitude feedback
    }
  }

  async stop() {
    if (!this.recorder) return;
    const recorder = this.recorder;
    const done = new Promise((resolve) => recorder.addEventListener('stop', resolve, { once: true }));
    try { recorder.stop(); } catch {}
    await done;
    cancelAnimationFrame(this.rafId);
    try { this.audioCtx?.close(); } catch {}
    this.stream?.getTracks().forEach((t) => t.stop());
    this.recorder = null;
    this.stream = null;
    this.audioCtx = null;
    this.analyser = null;
    this.onAmplitude?.(0);
  }
}
