import { Conversation } from '../../models/Conversation.js';
import { personalityService } from '../personality/personality.service.js';
import { aiOrchestrator } from '../ai/orchestrator.service.js';
import { redis } from '../../config/database.js';
import { config } from '../../config/index.js';
import { logger } from '../../utils/logger.js';
import { NotFoundError } from '../../utils/errors.js';
import crypto from 'node:crypto';

/**
 * ConversationService is the orchestration boundary between transport (HTTP /
 * WebSocket) and the AI brain. It owns:
 *
 *   - session lifecycle (create / resume / end)
 *   - turn-by-turn state persistence (Mongo for durability, Redis for hot-path)
 *   - rolling summarization when history exceeds the LLM window
 *   - the single `handleTurn()` entry point every transport uses
 *
 * Transport layers (REST controller, Socket gateway) are thin — they just
 * marshal input, call handleTurn(), and pipe results. All business logic
 * lives here.
 */

const sessionKey = (sessionId) => `session:${sessionId}`;

class ConversationService {
  /**
   * Start a new session with a chosen personality. Returns sessionId + the
   * persona's greeting so the UI can immediately render an opening turn.
   */
  async startSession({ personalitySlug, kioskId, userAgent, language = 'en' }) {
    const personality = await personalityService.getBySlug(personalitySlug);
    const sessionId = crypto.randomUUID();

    const conversation = await Conversation.create({
      sessionId,
      personalityId: personality._id,
      language,
      messages: [],
      metadata: { kioskId, userAgent, startedAt: new Date(), turnCount: 0 },
    });

    // Cache the lightweight session descriptor in Redis for fast resumption.
    await redis.set(
      sessionKey(sessionId),
      JSON.stringify({ conversationId: conversation._id.toString(), personalitySlug, language }),
      'EX',
      config.SESSION_TTL_SECONDS
    );

    return {
      sessionId,
      personality: {
        slug: personality.slug,
        name: personality.name,
        title: personality.title,
        avatarUrl: personality.avatarUrl,
        accentColor: personality.accentColor,
        greeting: personality.greeting,
      },
    };
  }

  async resumeSession(sessionId) {
    const cached = await redis.get(sessionKey(sessionId));
    if (cached) {
      const { conversationId, personalitySlug, language } = JSON.parse(cached);
      // Extend TTL on every resume — active sessions stay hot.
      await redis.expire(sessionKey(sessionId), config.SESSION_TTL_SECONDS);
      return { conversationId, personalitySlug, language };
    }
    // Cache miss — try Mongo (session survived a Redis flush / restart).
    const conv = await Conversation.findOne({ sessionId }).lean();
    if (!conv) throw new NotFoundError('Session');
    const personality = await personalityService.getById(conv.personalityId);
    const payload = {
      conversationId: conv._id.toString(),
      personalitySlug: personality.slug,
      language: conv.language,
    };
    await redis.set(sessionKey(sessionId), JSON.stringify(payload), 'EX', config.SESSION_TTL_SECONDS);
    return payload;
  }

  /**
   * The one method every transport calls. Given a session + user text, it:
   *   1. Loads conversation state
   *   2. Runs the orchestrator
   *   3. Persists both user + assistant turns
   *   4. Triggers background summarization if history is long
   */
  async handleTurn({ sessionId, userText, signal }) {
    const { conversationId } = await this.resumeSession(sessionId);

    const conv = await Conversation.findById(conversationId);
    if (!conv) throw new NotFoundError('Conversation');

    const personality = await personalityService.getById(conv.personalityId);

    const response = await aiOrchestrator.respond({
      userInput: userText,
      personality,
      history: conv.messages,
      summary: conv.summary,
      language: conv.language,
      signal,
    });

    // Persist both turns atomically via $push so concurrent writes don't clobber.
    const userMessage = { role: 'user', content: userText, createdAt: new Date() };
    const assistantMessage = {
      role: 'assistant',
      content: response.text,
      model: response.model,
      latencyMs: response.latencyMs,
      tokensIn: response.tokensIn,
      tokensOut: response.tokensOut,
      structured: response.structured,
      createdAt: new Date(),
    };

    await Conversation.updateOne(
      { _id: conv._id },
      {
        $push: { messages: { $each: [userMessage, assistantMessage] } },
        $inc: { 'metadata.turnCount': 1 },
      }
    );

    // Fire-and-forget summarization when the transcript grows large. We don't
    // await — the next turn will pick up the fresh summary if it's ready.
    if (conv.messages.length + 2 > config.MAX_CONVERSATION_TURNS) {
      this._maybeSummarize(conv._id).catch((err) =>
        logger.warn({ err: err.message }, 'summarization failed')
      );
    }

    return { response, personality, assistantMessageId: assistantMessage._id };
  }

  async _maybeSummarize(conversationId) {
    const conv = await Conversation.findById(conversationId);
    if (!conv) return;
    // Summarize the oldest half, keep the recent half verbatim.
    const cutoff = Math.floor(conv.messages.length / 2);
    const toSummarize = conv.messages.slice(0, cutoff);
    const summary = await aiOrchestrator.summarize(toSummarize);
    if (!summary) return;
    await Conversation.updateOne(
      { _id: conversationId },
      { $set: { summary, messages: conv.messages.slice(cutoff) } }
    );
    logger.debug({ conversationId: conversationId.toString() }, 'rolled conversation into summary');
  }

  async endSession(sessionId) {
    try {
      const { conversationId } = await this.resumeSession(sessionId);
      await Conversation.updateOne(
        { _id: conversationId },
        { $set: { 'metadata.endedAt': new Date() } }
      );
    } catch {
      // Already gone — no-op.
    }
    await redis.del(sessionKey(sessionId));
  }

  async getHistory(sessionId) {
    const { conversationId } = await this.resumeSession(sessionId);
    return Conversation.findById(conversationId).lean();
  }
}

export const conversationService = new ConversationService();
