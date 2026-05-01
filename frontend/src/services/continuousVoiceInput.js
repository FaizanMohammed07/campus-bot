function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function downsampleToPcm16(float32Buffer, inputSampleRate, outputSampleRate) {
  if (outputSampleRate >= inputSampleRate) {
    const pcm = new Int16Array(float32Buffer.length);
    for (let i = 0; i < float32Buffer.length; i += 1) {
      pcm[i] = Math.max(-1, Math.min(1, float32Buffer[i])) * 0x7fff;
    }
    return pcm.buffer;
  }

  const ratio = inputSampleRate / outputSampleRate;
  const outputLength = Math.round(float32Buffer.length / ratio);
  const pcm = new Int16Array(outputLength);
  let offsetResult = 0;
  let offsetBuffer = 0;

  while (offsetResult < outputLength) {
    const nextOffsetBuffer = Math.round((offsetResult + 1) * ratio);
    let sum = 0;
    let count = 0;
    for (let i = offsetBuffer; i < nextOffsetBuffer && i < float32Buffer.length; i += 1) {
      sum += float32Buffer[i];
      count += 1;
    }
    const sample = count ? sum / count : 0;
    pcm[offsetResult] = Math.max(-1, Math.min(1, sample)) * 0x7fff;
    offsetResult += 1;
    offsetBuffer = nextOffsetBuffer;
  }

  return pcm.buffer;
}

export class ContinuousVoiceInput {
  constructor({
    onReady,
    onAmplitude,
    onSpeechStart,
    onSpeechEnd,
    onAudioFrame,
    sampleRate = 16000,
    minSpeechFrames = 3,
    endSilenceMs = 900,
    maxUtteranceMs = 12000,
  } = {}) {
    this.onReady = onReady;
    this.onAmplitude = onAmplitude;
    this.onSpeechStart = onSpeechStart;
    this.onSpeechEnd = onSpeechEnd;
    this.onAudioFrame = onAudioFrame;
    this.targetSampleRate = sampleRate;
    this.minSpeechFrames = minSpeechFrames;
    this.endSilenceMs = endSilenceMs;
    this.maxUtteranceMs = maxUtteranceMs;

    this.stream = null;
    this.audioContext = null;
    this.source = null;
    this.processor = null;
    this.analyser = null;
    this.muteGain = null;
    this.detectionEnabled = false;
    this.speaking = false;
    this.speechFrames = 0;
    this.silenceMs = 0;
    this.speechStartedAt = 0;
    this.noiseFloor = 0.006;
    this.preSpeechChunks = [];
    this.maxPreSpeechChunks = 6;
    this.resumeTimer = null;
  }

  static isSupported() {
    return (
      typeof navigator !== 'undefined' &&
      navigator.mediaDevices?.getUserMedia &&
      typeof window !== 'undefined' &&
      Boolean(window.AudioContext || window.webkitAudioContext)
    );
  }

  async start() {
    if (this.audioContext) return;

    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: { ideal: 1 },
        echoCancellation: { ideal: true },
        noiseSuppression: { ideal: true },
        autoGainControl: { ideal: true },
        voiceIsolation: { ideal: true },
      },
    });

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    this.audioContext = new AudioCtx();
    this.source = this.audioContext.createMediaStreamSource(this.stream);

    const highPass = this.audioContext.createBiquadFilter();
    highPass.type = 'highpass';
    highPass.frequency.value = 120;

    const lowPass = this.audioContext.createBiquadFilter();
    lowPass.type = 'lowpass';
    lowPass.frequency.value = 4200;

    const compressor = this.audioContext.createDynamicsCompressor();
    compressor.threshold.value = -30;
    compressor.knee.value = 20;
    compressor.ratio.value = 12;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.25;

    this.analyser = this.audioContext.createAnalyser();
    this.analyser.fftSize = 512;
    this.analyser.smoothingTimeConstant = 0.15;

    this.processor = this.audioContext.createScriptProcessor(4096, 1, 1);
    this.muteGain = this.audioContext.createGain();
    this.muteGain.gain.value = 0;

    this.source.connect(highPass);
    highPass.connect(lowPass);
    lowPass.connect(compressor);
    compressor.connect(this.analyser);
    compressor.connect(this.processor);
    this.processor.connect(this.muteGain);
    this.muteGain.connect(this.audioContext.destination);

    this.processor.onaudioprocess = (event) => this._handleAudioProcess(event);
    this.onReady?.();
  }

  resumeDetection(delayMs = 0) {
    if (!this.audioContext) return;
    if (this.resumeTimer) {
      window.clearTimeout(this.resumeTimer);
      this.resumeTimer = null;
    }
    this.resumeTimer = window.setTimeout(() => {
      this.detectionEnabled = true;
      this.audioContext?.resume?.().catch(() => {});
    }, delayMs);
  }

  pauseDetection({ hard = true } = {}) {
    this.detectionEnabled = false;
    if (this.resumeTimer) {
      window.clearTimeout(this.resumeTimer);
      this.resumeTimer = null;
    }
    if (hard) {
      this.speaking = false;
      this.speechFrames = 0;
      this.silenceMs = 0;
      this.preSpeechChunks = [];
    }
    this.onAmplitude?.(0);
  }

  async stop() {
    this.pauseDetection({ hard: true });
    try {
      this.processor?.disconnect();
      this.source?.disconnect();
      this.analyser?.disconnect();
      this.muteGain?.disconnect();
    } catch {
      // Ignore teardown disconnect races.
    }
    this.processor = null;
    this.source = null;
    this.analyser = null;
    this.muteGain = null;
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = null;
    await this.audioContext?.close?.().catch(() => {});
    this.audioContext = null;
  }

  _handleAudioProcess(event) {
    const input = event.inputBuffer.getChannelData(0);
    const frameMs = (input.length / this.audioContext.sampleRate) * 1000;
    let rms = 0;
    let peak = 0;

    for (let i = 0; i < input.length; i += 1) {
      const sample = input[i];
      rms += sample * sample;
      peak = Math.max(peak, Math.abs(sample));
    }
    rms = Math.sqrt(rms / input.length);

    const amplitude = clamp((rms - this.noiseFloor) * 20, 0, 1);
    this.onAmplitude?.(this.detectionEnabled ? amplitude : 0);

    if (!this.detectionEnabled) return;

    if (!this.speaking && rms < this.noiseFloor * 2.2) {
      this.noiseFloor = this.noiseFloor * 0.96 + rms * 0.04;
    }

    const dynamicThreshold = Math.max(this.noiseFloor * 3.3, 0.012);
    const loudnessGate = Math.max(this.noiseFloor * 4.4, 0.02);
    const speechLike = rms > dynamicThreshold && peak > loudnessGate;
    const pcmChunk = downsampleToPcm16(input, this.audioContext.sampleRate, this.targetSampleRate);

    if (!this.speaking) {
      this.preSpeechChunks.push(pcmChunk);
      if (this.preSpeechChunks.length > this.maxPreSpeechChunks) {
        this.preSpeechChunks.shift();
      }

      if (speechLike) {
        this.speechFrames += 1;
      } else {
        this.speechFrames = Math.max(0, this.speechFrames - 1);
      }

      if (this.speechFrames >= this.minSpeechFrames) {
        this.speaking = true;
        this.speechStartedAt = Date.now();
        this.silenceMs = 0;
        const prerollChunks = [...this.preSpeechChunks];
        this.preSpeechChunks = [];
        this.onSpeechStart?.({ prerollChunks });
        this.onAudioFrame?.(pcmChunk);
      }
      return;
    }

    this.onAudioFrame?.(pcmChunk);

    if (speechLike || rms > dynamicThreshold * 0.82) {
      this.silenceMs = 0;
    } else {
      this.silenceMs += frameMs;
    }

    if (Date.now() - this.speechStartedAt >= this.maxUtteranceMs) {
      this._finishUtterance('max-duration');
      return;
    }

    if (this.silenceMs >= this.endSilenceMs) {
      this._finishUtterance('silence');
    }
  }

  _finishUtterance(reason) {
    this.speaking = false;
    this.speechFrames = 0;
    this.silenceMs = 0;
    this.preSpeechChunks = [];
    this.onSpeechEnd?.({ reason });
  }
}
