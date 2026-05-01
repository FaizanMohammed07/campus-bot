import { KnowledgeEntry } from '../models/KnowledgeEntry.js';
import { knowledgeService } from '../services/knowledge/knowledge.service.js';
import { asyncHandler, ok, created } from '../utils/http.js';
import { NotFoundError } from '../utils/errors.js';

export const listByTopic = asyncHandler(async (req, res) => {
  const entries = await knowledgeService.listByTopic(req.params.topic);
  ok(res, entries);
});

export const search = asyncHandler(async (req, res) => {
  const { q, limit } = req.query;
  const entries = await knowledgeService.retrieve({
    query: q,
    personality: null,
    limit: limit || 10,
  });
  ok(res, entries);
});

// ---- Admin ----------------------------------------------------------------

export const adminList = asyncHandler(async (req, res) => {
  const { topic, active, page = 1, pageSize = 50 } = req.query;
  const filter = {};
  if (topic) filter.topic = topic;
  if (active !== undefined) filter.active = active === 'true';

  const [items, total] = await Promise.all([
    KnowledgeEntry.find(filter)
      .sort({ topic: 1, priority: -1 })
      .skip((Number(page) - 1) * Number(pageSize))
      .limit(Number(pageSize))
      .lean(),
    KnowledgeEntry.countDocuments(filter),
  ]);

  ok(res, items, { total, page: Number(page), pageSize: Number(pageSize) });
});

export const adminCreate = asyncHandler(async (req, res) => {
  const entry = await KnowledgeEntry.create(req.body);
  created(res, entry);
});

export const adminUpdate = asyncHandler(async (req, res) => {
  const updated = await KnowledgeEntry.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  });
  if (!updated) throw new NotFoundError('Knowledge entry');
  ok(res, updated);
});

export const adminDelete = asyncHandler(async (req, res) => {
  const deleted = await KnowledgeEntry.findByIdAndDelete(req.params.id);
  if (!deleted) throw new NotFoundError('Knowledge entry');
  ok(res, { id: req.params.id });
});
