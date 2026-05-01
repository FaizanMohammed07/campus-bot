import { personalityService } from '../services/personality/personality.service.js';
import { Personality } from '../models/Personality.js';
import { asyncHandler, ok, created } from '../utils/http.js';
import { NotFoundError } from '../utils/errors.js';

const toPublic = (p) => ({
  slug: p.slug,
  name: p.name,
  title: p.title,
  department: p.department,
  bio: p.bio,
  avatarUrl: p.avatarUrl,
  accentColor: p.accentColor,
  tone: p.tone,
  greeting: p.greeting,
  languages: p.languages,
  knowledgeScopes: p.knowledgeScopes,
  animation: p.animation,
  interaction: p.interaction,
  voice: { languageCode: p.voice?.languageCode || 'en' },
});

export const listPublic = asyncHandler(async (_req, res) => {
  const list = await personalityService.listActive();
  ok(res, list.map(toPublic));
});

export const getPublic = asyncHandler(async (req, res) => {
  const p = await personalityService.getBySlug(req.params.slug);
  ok(res, toPublic(p));
});

export const adminList = asyncHandler(async (_req, res) => {
  const list = await Personality.find({}).sort({ order: 1, name: 1 }).lean();
  ok(res, list);
});

export const adminCreate = asyncHandler(async (req, res) => {
  const created_ = await Personality.create(req.body);
  personalityService.invalidate();
  created(res, created_);
});

export const adminUpdate = asyncHandler(async (req, res) => {
  const updated = await Personality.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  });
  if (!updated) throw new NotFoundError('Personality');
  personalityService.invalidate(updated.slug);
  ok(res, updated);
});

export const adminDelete = asyncHandler(async (req, res) => {
  const deleted = await Personality.findByIdAndDelete(req.params.id);
  if (!deleted) throw new NotFoundError('Personality');
  personalityService.invalidate(deleted.slug);
  ok(res, { id: req.params.id });
});
