import { Conversation } from '../models/Conversation.js';
import { Personality } from '../models/Personality.js';
import { KnowledgeEntry } from '../models/KnowledgeEntry.js';
import { asyncHandler, ok } from '../utils/http.js';

/**
 * Dashboard metrics. Aggregations run directly against Mongo — for a kiosk
 * handling thousands of turns/day this is fine. At higher scale, pre-compute
 * in a nightly job and cache the results in Redis.
 */

export const dashboard = asyncHandler(async (_req, res) => {
  const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const since7d = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [
    totalConversations,
    last24h,
    last7d,
    personalitiesCount,
    knowledgeCount,
    byPersonality,
    avgLatency,
  ] = await Promise.all([
    Conversation.countDocuments({}),
    Conversation.countDocuments({ createdAt: { $gte: since24h } }),
    Conversation.countDocuments({ createdAt: { $gte: since7d } }),
    Personality.countDocuments({ active: true }),
    KnowledgeEntry.countDocuments({ active: true }),
    Conversation.aggregate([
      { $match: { createdAt: { $gte: since7d } } },
      { $group: { _id: '$personalityId', count: { $sum: 1 }, turns: { $sum: '$metadata.turnCount' } } },
      { $lookup: { from: 'personalities', localField: '_id', foreignField: '_id', as: 'p' } },
      { $unwind: '$p' },
      { $project: { _id: 0, name: '$p.name', slug: '$p.slug', count: 1, turns: 1 } },
      { $sort: { count: -1 } },
    ]),
    Conversation.aggregate([
      { $match: { createdAt: { $gte: since7d } } },
      { $unwind: '$messages' },
      { $match: { 'messages.role': 'assistant', 'messages.latencyMs': { $ne: null } } },
      { $group: { _id: null, avg: { $avg: '$messages.latencyMs' }, p95: { $max: '$messages.latencyMs' } } },
    ]),
  ]);

  ok(res, {
    totals: { conversations: totalConversations, personalities: personalitiesCount, knowledge: knowledgeCount },
    activity: { last24h, last7d },
    byPersonality,
    latency: avgLatency[0] ? { avgMs: Math.round(avgLatency[0].avg), maxMs: avgLatency[0].p95 } : null,
  });
});

export const recentConversations = asyncHandler(async (req, res) => {
  const { limit = 20 } = req.query;
  const items = await Conversation.find({})
    .sort({ createdAt: -1 })
    .limit(Number(limit))
    .populate('personalityId', 'name slug title')
    .lean();
  ok(res, items);
});

export const getConversation = asyncHandler(async (req, res) => {
  const conv = await Conversation.findById(req.params.id)
    .populate('personalityId', 'name slug title')
    .lean();
  ok(res, conv);
});
