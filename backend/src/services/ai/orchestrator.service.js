import { llmProvider } from './llm.provider.js';
import { knowledgeService } from '../knowledge/knowledge.service.js';
import { personalityService } from '../personality/personality.service.js';
import { sanitizeUserInput, sanitizeAssistantOutput } from './safety.js';
import { logger } from '../../utils/logger.js';
import { config } from '../../config/index.js';

/**
 * AI Orchestrator — the brain.
 *
 * Takes a raw user query + conversation state, and produces a grounded,
 * persona-voiced response. Responsibilities:
 *
 *   1. Sanitize input (prompt injection defense)
 *   2. Retrieve relevant knowledge (RAG)
 *   3. Build persona-shaped system prompt
 *   4. Assemble conversation window (with rolling summary for long chats)
 *   5. Call LLM with timeout + fallback
 *   6. Post-process output for TTS-friendliness
 *   7. Extract follow-up suggestions
 *
 * Returns a response envelope with text, metadata, and structured data for UI.
 */

class AIOrchestrator {
  async respond({ userInput, personality, history = [], summary = '', language = 'en', signal }) {
    const cleanInput = sanitizeUserInput(userInput);
    if (!cleanInput) {
      return this._emptyResponse('I didn\'t catch that — could you say it again?');
    }

    const start = Date.now();

    // Retrieve knowledge in parallel with prompt assembly
    const entries = await knowledgeService.retrieve({
      query: cleanInput,
      personality,
      limit: 5,
      language,
    });
    const knowledgeContext = knowledgeService.formatAsContext(entries);

    const systemPrompt = personalityService.buildSystemPrompt(personality, {
      knowledgeContext,
      language,
    });

    const messages = this._assembleMessages({ systemPrompt, summary, history, userInput: cleanInput });

    const completion = await llmProvider.complete({
      messages,
      temperature: 0.7,
      maxTokens: 400,
      signal,
    });

    const cleanedText = sanitizeAssistantOutput(completion.text);
    const followUps = this._extractFollowUps(cleanedText, personality, entries);

    const latencyMs = Date.now() - start;
    logger.info(
      {
        personality: personality.slug,
        latencyMs,
        tokensIn: completion.tokensIn,
        tokensOut: completion.tokensOut,
        kbHits: entries.length,
      },
      'ai turn complete'
    );

    return {
      text: cleanedText,
      model: completion.model,
      latencyMs,
      tokensIn: completion.tokensIn,
      tokensOut: completion.tokensOut,
      source: completion.model === 'offline-fallback' ? 'offline' : 'live',
      followUps,
      // Structured payload surfaces the top KB entry as a UI card alongside
      // the voice response — great for showing fee tables, course lists, etc.
      structured: entries[0]?.structured || null,
      knowledgeUsed: entries.map((e) => ({ id: e._id, title: e.title, topic: e.topic })),
    };
  }

  _assembleMessages({ systemPrompt, summary, history, userInput }) {
    const messages = [{ role: 'system', content: systemPrompt }];

    // If older turns were rolled into a summary, prepend it as a system note.
    if (summary) {
      messages.push({
        role: 'system',
        content: `Summary of earlier conversation: ${summary}`,
      });
    }

    // Only include the most recent turns to stay within context budget.
    const window = history.slice(-config.MAX_CONVERSATION_TURNS);
    for (const msg of window) {
      if (msg.role === 'user' || msg.role === 'assistant') {
        messages.push({ role: msg.role, content: msg.content });
      }
    }

    messages.push({ role: 'user', content: userInput });
    return messages;
  }

  /**
   * Derive 2–3 follow-up suggestions based on topics present in retrieved KB.
   * These render as tappable chips under the response — key for voice-first
   * kiosks where users don't know what else to ask.
   */
  _extractFollowUps(_responseText, personality, kbEntries) {
    const scopes = personality.knowledgeScopes || [];
    const suggestionMap = {
      admissions: 'What are the admission requirements?',
      courses: 'What courses do you offer?',
      fees: 'Can you tell me about the fee structure?',
      departments: 'Tell me about the departments here.',
      placements: 'How are placements here?',
      facilities: 'What facilities are available on campus?',
      hostel: 'Tell me about hostel accommodation.',
      scholarships: 'Are there scholarships available?',
      events: 'What events are coming up?',
    };

    const usedTopics = new Set(kbEntries.map((e) => e.topic));
    const candidateTopics = scopes.length ? scopes : Object.keys(suggestionMap);

    // Prefer topics NOT yet covered this turn — pushes conversation forward.
    const ordered = [
      ...candidateTopics.filter((t) => !usedTopics.has(t)),
      ...candidateTopics.filter((t) => usedTopics.has(t)),
    ];

    return ordered
      .map((t) => suggestionMap[t])
      .filter(Boolean)
      .slice(0, 3);
  }

  _emptyResponse(text) {
    return {
      text,
      model: 'client',
      latencyMs: 0,
      tokensIn: 0,
      tokensOut: 0,
      source: 'client',
      followUps: [],
      structured: null,
      knowledgeUsed: [],
    };
  }

  /**
   * Generate a rolling summary of older messages when the conversation grows
   * beyond the window limit. Called opportunistically by ConversationService.
   */
  async summarize(messages) {
    if (messages.length < 6) return '';
    const transcript = messages
      .map((m) => `${m.role === 'user' ? 'Visitor' : 'Persona'}: ${m.content}`)
      .join('\n');
    const { text } = await llmProvider.complete({
      messages: [
        {
          role: 'system',
          content:
            'Summarize the following campus kiosk conversation in 2-3 sentences. Preserve key facts the visitor asked about and any commitments made.',
        },
        { role: 'user', content: transcript },
      ],
      temperature: 0.2,
      maxTokens: 150,
    });
    return text;
  }
}

export const aiOrchestrator = new AIOrchestrator();
