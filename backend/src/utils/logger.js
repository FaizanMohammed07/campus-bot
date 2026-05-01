import pino from 'pino';
import { config, isProd } from '../config/index.js';

export const logger = pino({
  level: isProd ? 'info' : 'debug',
  base: { service: 'smart-campus-backend', env: config.NODE_ENV },
  transport: isProd
    ? undefined
    : {
        target: 'pino-pretty',
        options: { colorize: true, translateTime: 'HH:MM:ss', ignore: 'pid,hostname,service,env' },
      },
});

export const childLogger = (bindings) => logger.child(bindings);
