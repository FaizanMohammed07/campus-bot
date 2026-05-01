/**
 * StreamingAudioPlayer
 *
 * The kiosk receives TTS audio as `audio:chunk` events from the server. We
 * play them as they arrive so the persona starts speaking quickly instead of
 * waiting for full mp3 synthesis.
 */

const AUDIO_MIME = 'audio/mpeg';

export class StreamingAudioPlayer {
  constructor({ onStart, onEnd, onAmplitude } = {}) {
    this.onStart = onStart;
    this.onEnd = onEnd;
    this.onAmplitude = onAmplitude;
    this.audio = null;
    this.mediaSource = null;
    this.sourceBuffer = null;
    this.queue = [];
    this.fallbackChunks = [];
    this.useMSE = typeof MediaSource !== 'undefined' && MediaSource.isTypeSupported(AUDIO_MIME);
    this.ended = false;
    this.started = false;
    this.audioCtx = null;
    this.analyser = null;
    this.rafId = null;
  }

  async start() {
    this.ended = false;
    this.started = false;
    this.queue = [];
    this.fallbackChunks = [];

    this.audio = new Audio();
    this.audio.autoplay = false;
    this.audio.preload = 'auto';
    this.audio.playsInline = true;

    if (this.useMSE) {
      this.mediaSource = new MediaSource();
      this.audio.src = URL.createObjectURL(this.mediaSource);
      await new Promise((resolve) => {
        this.mediaSource.addEventListener('sourceopen', resolve, { once: true });
      });
      this.sourceBuffer = this.mediaSource.addSourceBuffer(AUDIO_MIME);
      this.sourceBuffer.addEventListener('updateend', () => this._drainQueue());
    }

    this._attachAnalyser();
  }

  _attachAnalyser() {
    if (!this.onAmplitude || !this.audio) return;
    try {
      this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const source = this.audioCtx.createMediaElementSource(this.audio);
      this.analyser = this.audioCtx.createAnalyser();
      this.analyser.fftSize = 256;
      source.connect(this.analyser);
      this.analyser.connect(this.audioCtx.destination);

      const data = new Uint8Array(this.analyser.frequencyBinCount);
      const tick = () => {
        if (!this.analyser) return;
        this.analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i += 1) sum += data[i];
        this.onAmplitude?.(sum / data.length / 255);
        this.rafId = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      // Lip-sync is optional; playback should continue without it.
    }
  }

  pushChunk(chunk) {
    const bytes = chunk instanceof ArrayBuffer ? new Uint8Array(chunk) : chunk;
    if (this.useMSE) {
      this.queue.push(bytes);
      this._drainQueue();
    } else {
      this.fallbackChunks.push(bytes);
    }

    if (!this.started) {
      this.started = true;
      this.audioCtx?.resume?.().catch(() => {});
      this.audio.play().then(() => this.onStart?.()).catch(() => this.onStart?.());
    }
  }

  _drainQueue() {
    if (!this.sourceBuffer || this.sourceBuffer.updating || !this.queue.length) return;
    const chunk = this.queue.shift();
    try {
      this.sourceBuffer.appendBuffer(chunk);
    } catch (err) {
      if (err?.name === 'QuotaExceededError') {
        try {
          const played = this.audio.currentTime;
          if (played > 2) this.sourceBuffer.remove(0, played - 1);
        } catch {
          // Ignore eviction failures and allow the next chunk to retry.
        }
      }
    }
  }

  finish() {
    if (this.useMSE) {
      const waitForDrain = () => {
        if (this.queue.length || (this.sourceBuffer && this.sourceBuffer.updating)) {
          window.setTimeout(waitForDrain, 40);
          return;
        }
        try {
          this.mediaSource?.endOfStream();
        } catch {
          // endOfStream can throw if the source closed early.
        }
      };
      waitForDrain();
    } else if (this.audio) {
      const blob = new Blob(this.fallbackChunks, { type: AUDIO_MIME });
      this.audio.src = URL.createObjectURL(blob);
      this.audio.play().catch(() => {});
    }

    this.audio?.addEventListener('ended', () => this._cleanup(), { once: true });
  }

  stop() {
    try {
      this.audio?.pause();
    } catch {
      // Ignore pause failures while cleaning up.
    }
    this._cleanup();
  }

  _cleanup() {
    if (this.ended) return;
    this.ended = true;
    cancelAnimationFrame(this.rafId);
    this.onAmplitude?.(0);
    try {
      this.audioCtx?.close();
    } catch {
      // AudioContext may already be closed.
    }
    this.audioCtx = null;
    this.analyser = null;
    this.queue = [];
    this.fallbackChunks = [];
    this.audio = null;
    this.mediaSource = null;
    this.sourceBuffer = null;
    this.onEnd?.();
  }
}
