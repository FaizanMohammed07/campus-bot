function buildStreamingUrl(config) {
  const params = new URLSearchParams({
    sample_rate: String(config.sampleRate),
    encoding: config.encoding || 'pcm_s16le',
    token: config.token,
    format_turns: String(config.formatTurns ?? false),
    speech_model: config.speechModel,
    end_of_turn_confidence_threshold: String(config.endOfTurnConfidenceThreshold ?? 0.4),
    min_end_of_turn_silence_when_confident: String(
      config.minEndOfTurnSilenceWhenConfident ?? 240
    ),
    max_turn_silence: String(config.maxTurnSilence ?? 900),
    inactivity_timeout: String(config.inactivityTimeout ?? 30),
  });
  return `${config.websocketUrl}?${params.toString()}`;
}

export class AssemblyAIStreamingClient {
  constructor({
    onPartialTranscript,
    onFinalTranscript,
    onError,
    onOpen,
    onClose,
  } = {}) {
    this.onPartialTranscript = onPartialTranscript;
    this.onFinalTranscript = onFinalTranscript;
    this.onError = onError;
    this.onOpen = onOpen;
    this.onClose = onClose;
    this.ws = null;
    this.pendingAudio = [];
    this.latestTranscript = '';
    this.open = false;
    this.finalHandled = false;
    this.terminateTimer = null;
    this.fallbackFinalizeTimer = null;
  }

  connect(config) {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(buildStreamingUrl(config));
      this.ws = ws;
      ws.binaryType = 'arraybuffer';

      ws.addEventListener('open', () => {
        this.open = true;
        this._flushPendingAudio();
        this.onOpen?.();
        resolve();
      });

      ws.addEventListener('message', (event) => {
        try {
          const payload = JSON.parse(event.data);
          this._handleMessage(payload);
        } catch (err) {
          this.onError?.(err);
        }
      });

      ws.addEventListener('error', (event) => {
        const err = new Error(event?.message || 'AssemblyAI streaming connection failed');
        this.onError?.(err);
        if (!this.open) reject(err);
      });

      ws.addEventListener('close', () => {
        this._clearFinalizeTimers();
        this.open = false;
        this.onClose?.();
      });
    });
  }

  sendAudio(chunk) {
    if (!chunk) return;
    if (this.open && this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(chunk);
      return;
    }
    this.pendingAudio.push(chunk);
  }

  requestFinalize() {
    if (!this.ws || this.finalHandled) return;
    this._clearFinalizeTimers();
    this._sendJson({ type: 'ForceEndpoint' });
    this.terminateTimer = window.setTimeout(() => {
      this._sendJson({ type: 'Terminate' });
    }, 250);
    this.fallbackFinalizeTimer = window.setTimeout(() => {
      if (this.latestTranscript?.trim()) {
        this._emitFinal(this.latestTranscript.trim());
      } else {
        this.close();
      }
    }, 1200);
  }

  close() {
    this._clearFinalizeTimers();
    try {
      if (this.ws?.readyState === WebSocket.OPEN) {
        this._sendJson({ type: 'Terminate' });
      }
      this.ws?.close();
    } catch {
      // Ignore close races during cleanup.
    }
    this.ws = null;
    this.pendingAudio = [];
    this.open = false;
  }

  _handleMessage(payload) {
    if (payload.type === 'Turn') {
      const text = (payload.transcript || '').trim();
      if (!text) return;
      this.latestTranscript = text;
      this.onPartialTranscript?.({
        text,
        endOfTurn: Boolean(payload.end_of_turn),
        turnOrder: payload.turn_order,
      });
      if (payload.end_of_turn) {
        this._emitFinal(text);
      }
      return;
    }

    if (payload.type === 'Termination') {
      if (!this.finalHandled && this.latestTranscript?.trim()) {
        this._emitFinal(this.latestTranscript.trim());
      } else {
        this.close();
      }
    }
  }

  _emitFinal(text) {
    if (this.finalHandled) return;
    this.finalHandled = true;
    this._clearFinalizeTimers();
    this.onFinalTranscript?.(text);
    this.close();
  }

  _sendJson(payload) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  _flushPendingAudio() {
    if (!this.open || !this.pendingAudio.length) return;
    for (const chunk of this.pendingAudio) {
      this.ws.send(chunk);
    }
    this.pendingAudio = [];
  }

  _clearFinalizeTimers() {
    if (this.terminateTimer) {
      window.clearTimeout(this.terminateTimer);
      this.terminateTimer = null;
    }
    if (this.fallbackFinalizeTimer) {
      window.clearTimeout(this.fallbackFinalizeTimer);
      this.fallbackFinalizeTimer = null;
    }
  }
}
