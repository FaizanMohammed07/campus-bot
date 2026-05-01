import { Router } from 'express';
import { z } from 'zod';
import * as ctrl from '../controllers/personality.controller.js';
import { validate } from '../middlewares/validate.js';
import { requireAdmin, requireRole } from '../middlewares/auth.js';

const router = Router();

router.get('/', ctrl.listPublic);
router.get('/:slug', ctrl.getPublic);

const personalitySchema = z.object({
  slug: z.string().min(2).max(40).regex(/^[a-z0-9-]+$/),
  name: z.string().min(1).max(100),
  title: z.string().min(1).max(100),
  department: z.string().max(100).optional(),
  bio: z.string().max(2000).optional(),
  avatarUrl: z.string().url().or(z.literal('')).optional(),
  accentColor: z.string().optional(),
  tone: z.enum(['formal', 'friendly', 'warm', 'authoritative', 'mentor']).optional(),
  greeting: z.string().max(500).optional(),
  voice: z
    .object({
      voiceId: z.string().optional(),
      stability: z.number().min(0).max(1).optional(),
      similarityBoost: z.number().min(0).max(1).optional(),
      style: z.number().min(0).max(1).optional(),
      languageCode: z.string().optional(),
    })
    .optional(),
  animation: z
    .object({
      blinkIntervalMs: z.number().min(1500).max(12000).optional(),
      blinkVarianceMs: z.number().min(0).max(6000).optional(),
      blinkDurationMs: z.number().min(80).max(500).optional(),
      idleBreathSeconds: z.number().min(2).max(8).optional(),
      speakingMotion: z.number().min(0.02).max(0.2).optional(),
      listeningMotion: z.number().min(0.02).max(0.15).optional(),
      haloIntensity: z.number().min(0.2).max(1.5).optional(),
    })
    .optional(),
  interaction: z
    .object({
      speakingStyle: z.string().max(500).optional(),
      mannerisms: z.string().max(1000).optional(),
      responseCadence: z.string().max(500).optional(),
      presence: z.string().max(500).optional(),
    })
    .optional(),
  knowledgeScopes: z.array(z.string()).optional(),
  systemPromptAddendum: z.string().max(4000).optional(),
  languages: z.array(z.string()).optional(),
  order: z.number().optional(),
  active: z.boolean().optional(),
});

router.get('/admin/all', requireAdmin, ctrl.adminList);
router.post('/admin', requireAdmin, requireRole('admin', 'editor'), validate({ body: personalitySchema }), ctrl.adminCreate);
router.put('/admin/:id', requireAdmin, requireRole('admin', 'editor'), validate({ body: personalitySchema.partial() }), ctrl.adminUpdate);
router.delete('/admin/:id', requireAdmin, requireRole('admin'), ctrl.adminDelete);

export default router;
