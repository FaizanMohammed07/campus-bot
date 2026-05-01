/**
 * BrowserSpeechPlayer
 *
 * SpeechSynthesis fallback for environments where server-side TTS is not
 * configured. This keeps the kiosk audible without requiring ElevenLabs.
 */

export class BrowserSpeechPlayer {
  constructor({ onStart, onEnd, onError, onAmplitude } = {}) {
    this.onStart = onStart;
    this.onEnd = onEnd;
    this.onError = onError;
    this.onAmplitude = onAmplitude;
    this.utterance = null;
    this.intervalId = null;
    this.finished = false;
  }

  static isSupported() {
    return (
      typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      typeof SpeechSynthesisUtterance !== 'undefined'
    );
  }

  speak(text, { lang = 'en-US', rate = 1, pitch = 1, volume = 1 } = {}) {
    if (!BrowserSpeechPlayer.isSupported() || !text?.trim()) return false;

    this.stop();

    const utterance = new SpeechSynthesisUtterance(text.trim());
    this.finished = false;
    utterance.lang = lang;
    utterance.rate = rate;
    utterance.pitch = pitch;
    utterance.volume = volume;
    utterance.voice = this._pickVoice(lang);

    utterance.onstart = () => {
      this.onStart?.();
      this._startAmplitudePulse();
    };
    utterance.onend = () => this._finish();
    utterance.onerror = (event) => {
      this.onError?.(event);
      this._finish();
    };

    this.utterance = utterance;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
    return true;
  }

  stop() {
    if (!BrowserSpeechPlayer.isSupported()) return;
    window.speechSynthesis.cancel();
    this._finish();
  }

  _pickVoice(lang) {
    const voices = window.speechSynthesis.getVoices?.() || [];
    const wanted = String(lang || 'en-US').toLowerCase();
    return (
      voices.find((voice) => voice.lang?.toLowerCase() === wanted) ||
      voices.find((voice) => voice.lang?.toLowerCase().startsWith(wanted.split('-')[0])) ||
      voices[0] ||
      null
    );
  }

  _startAmplitudePulse() {
    this._stopAmplitudePulse();
    let flip = false;
    this.onAmplitude?.(0.2);
    this.intervalId = window.setInterval(() => {
      flip = !flip;
      this.onAmplitude?.(flip ? 0.45 : 0.22);
    }, 180);
  }

  _stopAmplitudePulse() {
    if (this.intervalId) {
      window.clearInterval(this.intervalId);
      this.intervalId = null;
    }
    this.onAmplitude?.(0);
  }

  _finish() {
    if (this.finished) return;
    this.finished = true;
    this._stopAmplitudePulse();
    this.utterance = null;
    this.onEnd?.();
  }
}
