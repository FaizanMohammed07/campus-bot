import { Server } from 'socket.io';
import { conversationService } from '../services/conversation/conversation.service.js';
import { ttsService } from '../services/voice/tts.service.js';
import { personalityService } from '../services/personality/personality.service.js';
import { streamingTokenService } from '../services/voice/streaming-token.service.js';
import { sanitizeUserInput } from '../services/ai/safety.js';
import { config, hasStreamingSTT, hasTTS, sttProvider } from '../config/index.js';
import { logger } from '../utils/logger.js';

export function createSocketServer(httpServer, corsOrigin) {
  const io = new Server(httpServer, {
    cors: { origin: corsOrigin, credentials: true },
    maxHttpBufferSize: 5 * 1024 * 1024,
    pingTimeout: 30_000,
  });

  io.on('connection', (socket) => {
    const log = logger.child({ socketId: socket.id });
    log.debug('socket connected');

    const state = {
      sessionId: null,
      inFlight: null,
    };

    const emitState = (nextState, extra = {}) => socket.emit('state', { state: nextState, ...extra });

    const safeError = (code, message) => {
      log.warn({ code, message }, 'socket error');
      socket.emit('error', { code, message });
      emitState('idle');
    };

    socket.on('session:start', async (payload, ack) => {
      try {
        const result = await conversationService.startSession({
          personalitySlug: payload?.personalitySlug,
          language: payload?.language || 'en',
          kioskId: payload?.kioskId || '',
          userAgent: socket.handshake.headers['user-agent'] || '',
        });
        state.sessionId = result.sessionId;
        socket.join(`session:${state.sessionId}`);
        socket.emit('session:ready', result);
        emitState('idle');
        ack?.({ ok: true, sessionId: result.sessionId });
      } catch (err) {
        log.error({ err: err.message }, 'session:start failed');
        ack?.({ ok: false, error: err.message });
      }
    });

    socket.on('session:end', async (_payload, ack) => {
      try {
        state.inFlight?.abort();
        if (state.sessionId) await conversationService.endSession(state.sessionId);
        state.sessionId = null;
        emitState('idle');
        ack?.({ ok: true });
      } catch (err) {
        ack?.({ ok: false, error: err.message });
      }
    });

    socket.on('stt:token', async (payload, ack) => {
      if (!state.sessionId) {
        ack?.({ ok: false, error: 'Start a session first' });
        return;
      }
      if (!hasStreamingSTT) {
        const missing = !config.ASSEMBLYAI_API_KEY
          ? 'Missing ASSEMBLYAI_API_KEY on the backend'
          : `STT provider is "${sttProvider || 'none'}", not AssemblyAI streaming`;
        ack?.({ ok: false, error: `AssemblyAI streaming is not configured. ${missing}.` });
        return;
      }

      try {
        const data = await streamingTokenService.createClientSessionConfig({
          expiresInSeconds: payload?.expiresInSeconds,
          maxSessionDurationSeconds: payload?.maxSessionDurationSeconds,
        });
        ack?.({ ok: true, data });
      } catch (err) {
        log.error({ err: err.message }, 'stt:token failed');
        ack?.({ ok: false, error: err.message });
      }
    });

    socket.on('text:turn', async (payload) => {
      if (!state.sessionId) return safeError('NO_SESSION', 'Start a session first');
      const text = sanitizeUserInput(payload?.text);
      if (!text) return safeError('EMPTY_INPUT', 'No text provided');
      await handleTurn(text);
    });

    socket.on('turn:cancel', () => {
      state.inFlight?.abort();
      emitState('idle');
    });

    async function handleTurn(userText) {
      state.inFlight?.abort();
      const controller = new AbortController();
      state.inFlight = controller;

      emitState('processing', { stage: 'reasoning' });

      try {
        const { response, personality } = await conversationService.handleTurn({
          sessionId: state.sessionId,
          userText,
          signal: controller.signal,
        });

        socket.emit('response:text', {
          text: response.text,
          followUps: response.followUps,
          structured: response.structured,
          model: response.model,
          latencyMs: response.latencyMs,
          source: response.source,
        });

        if (!hasTTS || !personality.voice?.voiceId || response.source === 'client') {
          emitState('idle');
          return;
        }

        emitState('speaking');
        await streamAudio(response.text, personality.voice, controller.signal);
        emitState('idle');
      } catch (err) {
        if (controller.signal.aborted) return;
        safeError('TURN_FAILED', err.message);
      } finally {
        if (state.inFlight === controller) state.inFlight = null;
      }
    }

    async function streamAudio(text, voice, signal) {
      try {
        const { stream, mimeType } = await ttsService.stream({ text, voice });
        socket.emit('audio:start', { mimeType });

        await new Promise((resolve, reject) => {
          const onAbort = () => {
            stream.destroy();
            reject(new Error('aborted'));
          };
          signal.addEventListener('abort', onAbort, { once: true });

          stream.on('data', (chunk) => {
            socket.emit('audio:chunk', chunk);
          });
          stream.on('end', () => {
            signal.removeEventListener('abort', onAbort);
            socket.emit('audio:end');
            resolve();
          });
          stream.on('error', (err) => {
            signal.removeEventListener('abort', onAbort);
            reject(err);
          });
        });
      } catch (err) {
        if (err.message === 'aborted') return;
        log.warn({ err: err.message }, 'tts stream failed');
        socket.emit('audio:end', { failed: true });
      }
    }

    socket.on('personalities:list', async (_payload, ack) => {
      try {
        const list = await personalityService.listActive();
        ack?.({ ok: true, data: list });
      } catch (err) {
        ack?.({ ok: false, error: err.message });
      }
    });

    socket.on('disconnect', (reason) => {
      log.debug({ reason }, 'socket disconnected');
      state.inFlight?.abort();
    });
  });

  return io;
}
