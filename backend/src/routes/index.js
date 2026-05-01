import { Router } from 'express';
import mongoose from 'mongoose';
import { redis } from '../config/database.js';
import { hasLLM, hasSTT, hasStreamingSTT, hasTTS, sttProvider } from '../config/index.js';
import personalityRoutes from './personality.routes.js';
import conversationRoutes from './conversation.routes.js';
import knowledgeRoutes from './knowledge.routes.js';
import adminRoutes from './admin.routes.js';

const router = Router();

router.get('/health', async (_req, res) => {
  let redisOk = false;
  try {
    redisOk = (await redis.ping()) === 'PONG';
  } catch {
    redisOk = false;
  }
  const mongoOk = mongoose.connection.readyState === 1;
  const healthy = mongoOk; // redis is optional
  res.status(healthy ? 200 : 503).json({
    ok: healthy,
    data: {
      mongo: mongoOk,
      redis: redisOk,
      providers: {
        llm: hasLLM,
        stt: hasSTT,
        sttProvider,
        streamingStt: hasStreamingSTT,
        tts: hasTTS,
        ttsProvider: hasTTS ? 'elevenlabs' : null,
      },
      uptimeSec: Math.round(process.uptime()),
    },
  });
});

router.use('/personalities', personalityRoutes);
router.use('/conversation', conversationRoutes);
router.use('/knowledge', knowledgeRoutes);
router.use('/admin', adminRoutes);

export default router;
