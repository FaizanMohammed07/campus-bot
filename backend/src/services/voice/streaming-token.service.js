import axios from 'axios';
import { config, hasStreamingSTT } from '../../config/index.js';
import { UpstreamError } from '../../utils/errors.js';

class StreamingTokenService {
  async createClientSessionConfig({
    expiresInSeconds = config.ASSEMBLYAI_STREAMING_TOKEN_TTL_SEC,
    maxSessionDurationSeconds = config.ASSEMBLYAI_STREAMING_SESSION_MAX_SEC,
  } = {}) {
    if (!hasStreamingSTT) {
      throw new UpstreamError('assemblyai', new Error('Streaming STT is not configured'));
    }

    try {
      const token = await this._generateToken({ expiresInSeconds, maxSessionDurationSeconds });
      return {
        token,
        websocketUrl: config.ASSEMBLYAI_STREAMING_WS_URL,
        sampleRate: config.ASSEMBLYAI_STREAMING_SAMPLE_RATE,
        encoding: 'pcm_s16le',
        speechModel: config.ASSEMBLYAI_STREAMING_MODEL,
        formatTurns: false,
        endOfTurnConfidenceThreshold: config.ASSEMBLYAI_EOT_CONFIDENCE,
        minEndOfTurnSilenceWhenConfident: config.ASSEMBLYAI_MIN_END_SILENCE_MS,
        maxTurnSilence: config.ASSEMBLYAI_MAX_TURN_SILENCE_MS,
        inactivityTimeout: config.ASSEMBLYAI_INACTIVITY_TIMEOUT_SEC,
      };
    } catch (err) {
      throw new UpstreamError('assemblyai', err);
    }
  }

  async _generateToken({ expiresInSeconds, maxSessionDurationSeconds }) {
    const baseUrl = config.ASSEMBLYAI_STREAMING_BASE_URL.replace(/\/+$/, '');
    const res = await axios.get(`${baseUrl}/v3/token`, {
      headers: { Authorization: config.ASSEMBLYAI_API_KEY },
      params: {
        expires_in_seconds: expiresInSeconds,
        max_session_duration_seconds: maxSessionDurationSeconds,
      },
      timeout: 10_000,
    });
    if (!res.data?.token) throw new Error('temporary streaming token missing');
    return res.data.token;
  }
}

export const streamingTokenService = new StreamingTokenService();
