import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import * as ctrl from '../controllers/conversation.controller.js';
import { validate } from '../middlewares/validate.js';
import { aiLimiter } from '../middlewares/rateLimit.js';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 }, // 25 MB cap matches Whisper
});

const startSchema = z.object({
  personalitySlug: z.string().min(1),
  language: z.string().default('en'),
  kioskId: z.string().optional(),
});

const turnSchema = z.object({ text: z.string().min(1).max(1000) });

const speakSchema = z.object({
  text: z.string().min(1).max(2000),
  personalitySlug: z.string().min(1),
});

router.post('/session', validate({ body: startSchema }), ctrl.startSession);
router.delete('/session/:sessionId', ctrl.endSession);
router.get('/session/:sessionId/history', ctrl.getHistory);

router.post(
  '/session/:sessionId/turn/text',
  aiLimiter,
  validate({ body: turnSchema }),
  ctrl.textTurn
);

router.post(
  '/session/:sessionId/turn/voice',
  aiLimiter,
  upload.single('audio'),
  ctrl.voiceTurn
);

router.post('/speak', aiLimiter, validate({ body: speakSchema }), ctrl.speak);

export default router;
