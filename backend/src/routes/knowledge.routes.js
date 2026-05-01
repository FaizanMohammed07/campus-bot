import { Router } from 'express';
import { z } from 'zod';
import * as ctrl from '../controllers/knowledge.controller.js';
import { validate } from '../middlewares/validate.js';
import { requireAdmin, requireRole } from '../middlewares/auth.js';

const router = Router();

router.get('/topic/:topic', ctrl.listByTopic);
router.get(
  '/search',
  validate({
    query: z.object({
      q: z.string().min(1),
      limit: z.coerce.number().min(1).max(20).optional(),
    }),
  }),
  ctrl.search
);

const entrySchema = z.object({
  topic: z.string().min(1),
  title: z.string().min(1).max(200),
  content: z.string().min(1).max(4000),
  tags: z.array(z.string()).optional(),
  structured: z.any().optional(),
  language: z.string().optional(),
  priority: z.number().optional(),
  active: z.boolean().optional(),
});

router.get('/admin', requireAdmin, ctrl.adminList);
router.post(
  '/admin',
  requireAdmin,
  requireRole('admin', 'editor'),
  validate({ body: entrySchema }),
  ctrl.adminCreate
);
router.put(
  '/admin/:id',
  requireAdmin,
  requireRole('admin', 'editor'),
  validate({ body: entrySchema.partial() }),
  ctrl.adminUpdate
);
router.delete('/admin/:id', requireAdmin, requireRole('admin'), ctrl.adminDelete);

export default router;
