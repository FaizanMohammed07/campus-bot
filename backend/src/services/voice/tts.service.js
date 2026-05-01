import axios from 'axios';
import { config, hasTTS } from '../../config/index.js';
import { logger } from '../../utils/logger.js';
import { UpstreamError } from '../../utils/errors.js';

/**
 * Text-to-speech via ElevenLabs.
 *
 * Two modes:
 *   - synthesize()  → returns a complete Buffer (mp3). Use for short replies
 *                     or when you need the full audio before playback.
 *   - stream()      → returns a Node Readable stream. Use for live kiosk
 *                     playback — chunks arrive in ~200ms, so the persona
 *                     starts talking before the full audio is generated.
 *
 * Each personality has its own voice_id (ElevenLabs voice cloning). The
 * stability/similarity knobs per-persona let us dial in the vibe (formal
 * Chairman = high stability; warm Principal = medium).
 */

const ELEVEN_BASE = 'https://api.elevenlabs.io/v1';

class TTSService {
  _voiceSettings(voice) {
    return {
      stability: voice?.stability ?? 0.5,
      similarity_boost: voice?.similarityBoost ?? 0.75,
      style: voice?.style ?? 0.0,
      use_speaker_boost: true,
    };
  }

  _validate(voice) {
    if (!hasTTS) throw new UpstreamError('elevenlabs', new Error('TTS not configured'));
    if (!voice?.voiceId) throw new UpstreamError('elevenlabs', new Error('voice_id missing for personality'));
  }

  async synthesize({ text, voice }) {
    this._validate(voice);
    const url = `${ELEVEN_BASE}/text-to-speech/${voice.voiceId}`;
    const start = Date.now();
    try {
      const res = await axios.post(
        url,
        { text, model_id: config.ELEVENLABS_MODEL, voice_settings: this._voiceSettings(voice) },
        {
          headers: {
            'xi-api-key': config.ELEVENLABS_API_KEY,
            'Content-Type': 'application/json',
            Accept: 'audio/mpeg',
          },
          responseType: 'arraybuffer',
          timeout: 20_000,
        }
      );
      logger.debug({ ms: Date.now() - start, bytes: res.data.byteLength }, 'tts ok');
      return { audio: Buffer.from(res.data), mimeType: 'audio/mpeg' };
    } catch (err) {
      logger.error({ err: err.message, status: err.response?.status }, 'tts failed');
      throw new UpstreamError('elevenlabs', err);
    }
  }

  /**
   * Returns a Node Readable stream of mp3 chunks. Caller pipes into the
   * socket / response — do NOT buffer the full stream before sending or
   * you defeat the latency win.
   */
  async stream({ text, voice }) {
    this._validate(voice);
    const url = `${ELEVEN_BASE}/text-to-speech/${voice.voiceId}/stream`;
    try {
      const res = await axios.post(
        url,
        { text, model_id: config.ELEVENLABS_MODEL, voice_settings: this._voiceSettings(voice) },
        {
          headers: {
            'xi-api-key': config.ELEVENLABS_API_KEY,
            'Content-Type': 'application/json',
            Accept: 'audio/mpeg',
          },
          responseType: 'stream',
          timeout: 30_000,
        }
      );
      return { stream: res.data, mimeType: 'audio/mpeg' };
    } catch (err) {
      logger.error({ err: err.message, status: err.response?.status }, 'tts stream failed');
      throw new UpstreamError('elevenlabs', err);
    }
  }
}

export const ttsService = new TTSService();
