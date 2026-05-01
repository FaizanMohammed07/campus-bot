import axios from 'axios';
import FormData from 'form-data';
import { config, hasSTT, sttProvider } from '../../config/index.js';
import { logger } from '../../utils/logger.js';
import { UpstreamError } from '../../utils/errors.js';

/**
 * Speech-to-text provider abstraction.
 *
 * Input contract: Buffer of audio bytes + mimeType (for example 'audio/webm').
 * Output contract: { text, language, durationMs }.
 *
 * The frontend records in webm/opus, which both AssemblyAI and OpenAI accept
 * without any local transcoding step.
 */

const WHISPER_URL = 'https://api.openai.com/v1/audio/transcriptions';
const ASSEMBLY_UPLOAD_PATH = '/v2/upload';
const ASSEMBLY_TRANSCRIPT_PATH = '/v2/transcript';
const MIME_TO_EXT = {
  'audio/webm': 'webm',
  'audio/webm;codecs=opus': 'webm',
  'audio/ogg': 'ogg',
  'audio/mpeg': 'mp3',
  'audio/mp4': 'm4a',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
};

class STTService {
  async transcribe({ audioBuffer, mimeType = 'audio/webm', language = 'en' }) {
    if (!hasSTT) {
      logger.warn('STT called but no speech-to-text provider is configured');
      throw new UpstreamError('stt', new Error('STT not configured'));
    }

    if (!Buffer.isBuffer(audioBuffer) || audioBuffer.length === 0) {
      throw new UpstreamError(sttProvider || 'stt', new Error('empty audio buffer'));
    }

    if (sttProvider === 'assemblyai') {
      return this._transcribeWithAssemblyAI({ audioBuffer, language });
    }

    return this._transcribeWithOpenAI({ audioBuffer, mimeType, language });
  }

  async _transcribeWithOpenAI({ audioBuffer, mimeType, language }) {
    const ext = MIME_TO_EXT[mimeType] || 'webm';
    const form = new FormData();
    form.append('file', audioBuffer, { filename: `audio.${ext}`, contentType: mimeType });
    form.append('model', 'whisper-1');
    form.append('response_format', 'verbose_json');
    if (language) form.append('language', language);

    const start = Date.now();
    try {
      const res = await axios.post(WHISPER_URL, form, {
        headers: { ...form.getHeaders(), Authorization: `Bearer ${config.OPENAI_API_KEY}` },
        maxBodyLength: 25 * 1024 * 1024,
        timeout: 20_000,
      });
      const data = res.data;
      logger.debug(
        { ms: Date.now() - start, duration: data.duration, lang: data.language, provider: 'openai' },
        'stt ok'
      );
      return {
        text: (data.text || '').trim(),
        language: data.language || language,
        durationMs: Math.round((data.duration || 0) * 1000),
      };
    } catch (err) {
      logger.error({ err: err.message, status: err.response?.status, provider: 'openai' }, 'stt failed');
      throw new UpstreamError('openai', err);
    }
  }

  async _transcribeWithAssemblyAI({ audioBuffer, language }) {
    const baseURL = config.ASSEMBLYAI_BASE_URL.replace(/\/+$/, '');
    const authHeader = { Authorization: config.ASSEMBLYAI_API_KEY };
    const start = Date.now();

    try {
      const uploadRes = await axios.post(`${baseURL}${ASSEMBLY_UPLOAD_PATH}`, audioBuffer, {
        headers: { ...authHeader, 'Content-Type': 'application/octet-stream' },
        maxBodyLength: 25 * 1024 * 1024,
        timeout: 20_000,
      });

      const uploadUrl = uploadRes.data?.upload_url;
      if (!uploadUrl) throw new Error('upload url missing');

      const transcriptRes = await axios.post(
        `${baseURL}${ASSEMBLY_TRANSCRIPT_PATH}`,
        {
          audio_url: uploadUrl,
          speech_models: [config.ASSEMBLYAI_SPEECH_MODEL],
          punctuate: true,
          format_text: true,
          language_detection: !language,
          ...(language ? { language_code: this._toAssemblyLanguage(language) } : {}),
        },
        {
          headers: { ...authHeader, 'Content-Type': 'application/json' },
          timeout: 20_000,
        }
      );

      const transcriptId = transcriptRes.data?.id;
      if (!transcriptId) throw new Error('transcript id missing');

      const data = await this._pollAssemblyTranscript({ baseURL, transcriptId, authHeader });
      logger.debug(
        {
          ms: Date.now() - start,
          duration: data.audio_duration,
          lang: data.language_code,
          provider: 'assemblyai',
          speechModel: data.speech_model_used || data.speech_models?.[0] || null,
        },
        'stt ok'
      );
      return {
        text: (data.text || '').trim(),
        language: data.language_code || language,
        durationMs: Math.round((data.audio_duration || 0) * 1000),
      };
    } catch (err) {
      logger.error(
        { err: err.message, status: err.response?.status, provider: 'assemblyai' },
        'stt failed'
      );
      throw new UpstreamError('assemblyai', err);
    }
  }

  async _pollAssemblyTranscript({ baseURL, transcriptId, authHeader }) {
    const deadline = Date.now() + 45_000;

    while (Date.now() < deadline) {
      const res = await axios.get(`${baseURL}${ASSEMBLY_TRANSCRIPT_PATH}/${transcriptId}`, {
        headers: authHeader,
        timeout: 10_000,
      });
      const data = res.data;
      if (data?.status === 'completed') return data;
      if (data?.status === 'error') {
        throw new Error(data.error || 'AssemblyAI transcription failed');
      }
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }

    throw new Error('AssemblyAI transcription timed out');
  }

  _toAssemblyLanguage(language) {
    const normalized = String(language || '')
      .trim()
      .toLowerCase()
      .replace('-', '_');
    const map = {
      en: 'en_us',
      hi: 'hi',
    };
    return map[normalized] || normalized || 'en_us';
  }
}

export const sttService = new STTService();
