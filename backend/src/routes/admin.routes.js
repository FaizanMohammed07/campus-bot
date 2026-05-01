import { Router } from 'express';
import { z } from 'zod';
import * as auth from '../controllers/auth.controller.js';
import * as analytics from '../controllers/analytics.controller.js';
import { validate } from '../middlewares/validate.js';
import { requireAdmin } from '../middlewares/auth.js';
import { authLimiter } from '../middlewares/rateLimit.js';

const router = Router();

router.post(
  '/auth/login',
  authLimiter,
  validate({
    body: z.object({
      email: z.string().email(),
      password: z.string().min(6),
    }),
  }),
  auth.login
);

router.get('/auth/me', requireAdmin, auth.me);

router.get('/analytics/dashboard', requireAdmin, analytics.dashboard);
router.get('/analytics/conversations', requireAdmin, analytics.recentConversations);
router.get('/analytics/conversations/:id', requireAdmin, analytics.getConversation);

export default router;
