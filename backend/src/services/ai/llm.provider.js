import axios from 'axios';
import { config, hasLLM } from '../../config/index.js';
import { logger } from '../../utils/logger.js';
import { UpstreamError } from '../../utils/errors.js';

/**
 * LLM provider abstraction. All AI calls go through `llmProvider.complete()`
 * so swapping models, adding retries, or routing to different providers per
 * request is a one-place change.
 *
 * Reliability features:
 *   - Primary + fallback model (different providers, set via env)
 *   - 15s timeout (kiosk users won't wait longer)
 *   - Static offline fallback if both upstreams fail
 */

const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';

async function callOpenRouter({ model, messages, temperature = 0.7, maxTokens = 400, signal }) {
  const res = await axios.post(
    OPENROUTER_URL,
    {
      model,
      messages,
      temperature,
      max_tokens: maxTokens,
      // Structured output support could go here (response_format: json_schema)
    },
    {
      headers: {
        Authorization: `Bearer ${config.OPENROUTER_API_KEY}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://smart-campus.local',
        'X-Title': 'Smart Campus Assistant',
      },
      timeout: 15_000,
      signal,
    }
  );
  const choice = res.data?.choices?.[0];
  if (!choice?.message?.content) {
    throw new UpstreamError('openrouter', new Error('empty completion'));
  }
  return {
    text: choice.message.content.trim(),
    model: res.data.model || model,
    tokensIn: res.data.usage?.prompt_tokens ?? null,
    tokensOut: res.data.usage?.completion_tokens ?? null,
    finishReason: choice.finish_reason,
  };
}

class LLMProvider {
  async complete({ messages, temperature, maxTokens, signal }) {
    if (!hasLLM) {
      return this._offlineFallback(messages);
    }

    const start = Date.now();
    try {
      const result = await callOpenRouter({
        model: config.OPENROUTER_MODEL,
        messages,
        temperature,
        maxTokens,
        signal,
      });
      logger.debug({ ms: Date.now() - start, model: result.model }, 'llm primary ok');
      return result;
    } catch (err) {
      logger.warn({ err: err.message }, 'llm primary failed, trying fallback');
      try {
        const result = await callOpenRouter({
          model: config.OPENROUTER_FALLBACK_MODEL,
          messages,
          temperature,
          maxTokens,
          signal,
        });
        logger.debug({ ms: Date.now() - start, model: result.model }, 'llm fallback ok');
        return result;
      } catch (err2) {
        logger.error({ err: err2.message }, 'llm fallback also failed');
        return this._offlineFallback(messages);
      }
    }
  }

  /**
   * Last-resort static response so the kiosk never shows a hard failure.
   * The UI differentiates this from a live response via `source: 'offline'`.
   */
  _offlineFallback(messages) {
    const lastUser = [...messages].reverse().find((m) => m.role === 'user')?.content || '';
    const lower = lastUser.toLowerCase();

    const canned = {
      admission:
        "I'd love to help with admissions, but I'm having trouble reaching my records right now. Please visit the admissions office on the ground floor or call the helpline.",
      fee: "Fee details need a live lookup I can't do at the moment. The accounts office on the first floor can give you the exact figures.",
      course:
        "I can't pull up the full course catalog right now. You'll find the complete list at the department office or on the college website.",
    };

    const match = Object.entries(canned).find(([k]) => lower.includes(k));
    const text =
      match?.[1] ||
      "I'm having a brief connection issue and can't give you a reliable answer right now. Please try again in a moment, or ask at the reception desk.";

    return { text, model: 'offline-fallback', tokensIn: null, tokensOut: null, finishReason: 'offline' };
  }
}

export const llmProvider = new LLMProvider();
