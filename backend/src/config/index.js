import 'dotenv/config';
import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(4000),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),

  MONGO_URI: z.string().default('mongodb://localhost:27017/smart_campus'),
  REDIS_URL: z.string().optional(),

  JWT_SECRET: z.string().min(16, 'JWT_SECRET must be >=16 chars'),
  JWT_EXPIRES_IN: z.string().default('12h'),

  OPENROUTER_API_KEY: z.string().optional(),
  OPENROUTER_MODEL: z.string().default('anthropic/claude-3.5-sonnet'),
  OPENROUTER_FALLBACK_MODEL: z.string().default('openai/gpt-4o-mini'),

  STT_PROVIDER: z.enum(['auto', 'assemblyai', 'openai']).default('auto'),
  ASSEMBLYAI_API_KEY: z.string().optional(),
  ASSEMBLYAI_BASE_URL: z.string().url().default('https://api.assemblyai.com'),
  ASSEMBLYAI_SPEECH_MODEL: z.string().default('universal'),
  ASSEMBLYAI_STREAMING_BASE_URL: z.string().url().default('https://streaming.assemblyai.com'),
  ASSEMBLYAI_STREAMING_WS_URL: z.string().url().default('wss://streaming.assemblyai.com/v3/ws'),
  ASSEMBLYAI_STREAMING_MODEL: z.string().default('u3-rt-pro'),
  ASSEMBLYAI_STREAMING_SAMPLE_RATE: z.coerce.number().default(16000),
  ASSEMBLYAI_STREAMING_TOKEN_TTL_SEC: z.coerce.number().default(60),
  ASSEMBLYAI_STREAMING_SESSION_MAX_SEC: z.coerce.number().default(300),
  ASSEMBLYAI_EOT_CONFIDENCE: z.coerce.number().default(0.4),
  ASSEMBLYAI_MIN_END_SILENCE_MS: z.coerce.number().default(240),
  ASSEMBLYAI_MAX_TURN_SILENCE_MS: z.coerce.number().default(900),
  ASSEMBLYAI_INACTIVITY_TIMEOUT_SEC: z.coerce.number().default(30),
  OPENAI_API_KEY: z.string().optional(),

  ELEVENLABS_API_KEY: z.string().optional(),
  ELEVENLABS_MODEL: z.string().default('eleven_turbo_v2_5'),

  RATE_LIMIT_PER_MIN: z.coerce.number().default(60),
  MAX_CONVERSATION_TURNS: z.coerce.number().default(20),
  SESSION_TTL_SECONDS: z.coerce.number().default(1800),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const config = Object.freeze(parsed.data);

export const isProd = config.NODE_ENV === 'production';
export const hasLLM = Boolean(config.OPENROUTER_API_KEY);
export const hasTTS = Boolean(config.ELEVENLABS_API_KEY);

export function getSTTProvider() {
  if (config.STT_PROVIDER === 'assemblyai') {
    return config.ASSEMBLYAI_API_KEY ? 'assemblyai' : null;
  }
  if (config.STT_PROVIDER === 'openai') {
    return config.OPENAI_API_KEY ? 'openai' : null;
  }
  if (config.ASSEMBLYAI_API_KEY) return 'assemblyai';
  if (config.OPENAI_API_KEY) return 'openai';
  return null;
}

export const sttProvider = getSTTProvider();
export const hasSTT = Boolean(sttProvider);
export const hasStreamingSTT = sttProvider === 'assemblyai';
