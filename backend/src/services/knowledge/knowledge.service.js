import { KnowledgeEntry } from '../../models/KnowledgeEntry.js';
import { logger } from '../../utils/logger.js';

/**
 * KnowledgeService is the retrieval layer. Given a user query and the active
 * personality, it returns the most relevant knowledge entries to inject into
 * the LLM prompt as grounding context.
 *
 * Strategy (in order of preference):
 *   1. MongoDB text index score (lightweight BM25-style)
 *   2. Topic + tag overlap fallback
 *   3. Personality scope filtering — personas only answer within their remit
 *
 * This is deliberately not a vector DB. For a kiosk answering ~500 FAQs,
 * a text index retrieves in <20ms and is trivially auditable. If recall
 * becomes a problem, swap `retrieve()` with an embedding-based implementation
 * — the interface stays the same.
 */
class KnowledgeService {
  async retrieve({ query, personality, limit = 5, language = 'en' }) {
    const scopes = personality?.knowledgeScopes?.length ? personality.knowledgeScopes : null;

    const baseFilter = {
      active: true,
      language,
      ...(scopes && { topic: { $in: scopes } }),
    };

    // Phase 1 — text search
    let entries = [];
    if (query && query.trim().length > 2) {
      try {
        entries = await KnowledgeEntry.find(
          { ...baseFilter, $text: { $search: query } },
          { score: { $meta: 'textScore' } }
        )
          .sort({ score: { $meta: 'textScore' }, priority: -1 })
          .limit(limit)
          .lean();
      } catch (err) {
        logger.warn({ err }, 'text search failed, falling back to tag match');
      }
    }

    // Phase 2 — if text search returned nothing, fall back to priority-ranked
    // entries within scope. Better to ground on *something* than nothing.
    if (entries.length === 0) {
      entries = await KnowledgeEntry.find(baseFilter)
        .sort({ priority: -1, updatedAt: -1 })
        .limit(limit)
        .lean();
    }

    return entries;
  }

  /**
   * Format retrieved entries into a compact context block for the LLM.
   * Uses delimiters that are easy for the model to parse but unlikely to
   * appear in user input — reduces prompt-injection surface.
   */
  formatAsContext(entries) {
    if (!entries?.length) return '';
    const blocks = entries.map((e, i) => {
      const meta = [e.topic, ...(e.tags || [])].filter(Boolean).join(', ');
      return `[KB-${i + 1}] (${meta})\nTitle: ${e.title}\n${e.content}`;
    });
    return blocks.join('\n\n---\n\n');
  }

  async listByTopic(topic, limit = 20) {
    return KnowledgeEntry.find({ topic, active: true })
      .sort({ priority: -1 })
      .limit(limit)
      .lean();
  }
}

export const knowledgeService = new KnowledgeService();
