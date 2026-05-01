import { conversationService } from '../services/conversation/conversation.service.js';
import { ttsService } from '../services/voice/tts.service.js';
import { sttService } from '../services/voice/stt.service.js';
import { personalityService } from '../services/personality/personality.service.js';
import { asyncHandler, ok } from '../utils/http.js';
import { ValidationError } from '../utils/errors.js';
import { hasTTS } from '../config/index.js';

export const startSession = asyncHandler(async (req, res) => {
  const { personalitySlug, language, kioskId } = req.body;
  const result = await conversationService.startSession({
    personalitySlug,
    language,
    kioskId,
    userAgent: req.headers['user-agent'] || '',
  });
  ok(res, result);
});

export const endSession = asyncHandler(async (req, res) => {
  await conversationService.endSession(req.params.sessionId);
  ok(res, { ended: true });
});

export const getHistory = asyncHandler(async (req, res) => {
  const conv = await conversationService.getHistory(req.params.sessionId);
  ok(res, {
    sessionId: conv.sessionId,
    messages: conv.messages,
    turnCount: conv.metadata?.turnCount || 0,
    startedAt: conv.metadata?.startedAt,
  });
});

/**
 * Text-in, text-out turn. Use this from the frontend when the user typed
 * their question OR when you want to render the response as text-only.
 * Voice pipeline is separate (see /turn/voice below + socket gateway).
 */
export const textTurn = asyncHandler(async (req, res) => {
  const { sessionId } = req.params;
  const { text } = req.body;
  const { response } = await conversationService.handleTurn({ sessionId, userText: text });
  ok(res, response);
});

/**
 * Voice turn over REST: multipart audio upload → STT → AI → streams back
 * TTS audio with response metadata in a trailer header. The socket gateway
 * is the preferred real-time path; this REST endpoint exists as a fallback
 * for clients that can't use WebSockets.
 */
export const voiceTurn = asyncHandler(async (req, res) => {
  const { sessionId } = req.params;
  if (!req.file) throw new ValidationError({ audio: ['audio file required'] });

  const { text: userText } = await sttService.transcribe({
    audioBuffer: req.file.buffer,
    mimeType: req.file.mimetype,
  });

  if (!userText?.trim()) {
    return res.json({
      ok: true,
      data: { transcript: '', response: null, note: 'no speech detected' },
    });
  }

  const { response, personality } = await conversationService.handleTurn({
    sessionId,
    userText,
  });

  if (!hasTTS || !personality.voice?.voiceId) {
    return res.json({ ok: true, data: { transcript: userText, response, audio: null } });
  }

  const { audio, mimeType } = await ttsService.synthesize({
    text: response.text,
    voice: personality.voice,
  });

  res.setHeader('Content-Type', mimeType);
  res.setHeader('X-Transcript', encodeURIComponent(userText));
  res.setHeader('X-Response-Text', encodeURIComponent(response.text));
  res.setHeader('X-Response-Model', response.model);
  res.setHeader('X-Response-Latency-Ms', String(response.latencyMs));
  res.setHeader('X-Response-Source', response.source);
  res.send(audio);
});

/**
 * Standalone TTS endpoint — useful for replaying prior messages or pre-warming
 * voices. Takes { text, personalitySlug } and streams mp3 back.
 */
export const speak = asyncHandler(async (req, res) => {
  const { text, personalitySlug } = req.body;
  const personality = await personalityService.getBySlug(personalitySlug);
  const { stream, mimeType } = await ttsService.stream({ text, voice: personality.voice });
  res.setHeader('Content-Type', mimeType);
  res.setHeader('Cache-Control', 'no-cache');
  stream.pipe(res);
  stream.on('error', (err) => {
    if (!res.headersSent) res.status(502).end();
    else res.destroy(err);
  });
});
