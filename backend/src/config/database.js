import mongoose from 'mongoose';
import Redis from 'ioredis';
import { config } from './index.js';
import { logger } from '../utils/logger.js';

export async function connectMongo() {
  mongoose.set('strictQuery', true);
  await mongoose.connect(config.MONGO_URI, {
    serverSelectionTimeoutMS: 5000,
    maxPoolSize: 20,
  });
  logger.info('✅ MongoDB connected');

  mongoose.connection.on('disconnected', () => logger.warn('⚠️  MongoDB disconnected'));
  mongoose.connection.on('error', (err) => logger.error({ err }, 'MongoDB error'));
}

/**
 * Redis is optional. If REDIS_URL isn't set OR the connection fails, we fall
 * back to an in-memory Map with the same interface. The app MUST NOT crash
 * because Redis is down — sessions just become single-node.
 */
class MemoryStore {
  constructor() {
    this.map = new Map();
  }
  async get(key) {
    const entry = this.map.get(key);
    if (!entry) return null;
    if (entry.expiresAt && entry.expiresAt < Date.now()) {
      this.map.delete(key);
      return null;
    }
    return entry.value;
  }
  async set(key, value, mode, ttl) {
    const expiresAt = mode === 'EX' && ttl ? Date.now() + ttl * 1000 : null;
    this.map.set(key, { value, expiresAt });
    return 'OK';
  }
  async del(key) {
    return this.map.delete(key) ? 1 : 0;
  }
  async expire(key, seconds) {
    const entry = this.map.get(key);
    if (!entry) return 0;
    entry.expiresAt = Date.now() + seconds * 1000;
    return 1;
  }
  async ping() {
    return 'PONG';
  }
}

export let redis;

export async function connectRedis() {
  if (!config.REDIS_URL) {
    logger.warn('REDIS_URL not set — using in-memory session store');
    redis = new MemoryStore();
    return;
  }
  try {
    redis = new Redis(config.REDIS_URL, { lazyConnect: true, maxRetriesPerRequest: 2 });
    await redis.connect();
    await redis.ping();
    logger.info('✅ Redis connected');
  } catch (err) {
    logger.error({ err }, 'Redis failed — falling back to memory store');
    redis = new MemoryStore();
  }
}
