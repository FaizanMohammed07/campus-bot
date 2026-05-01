import http from 'node:http';
import { createApp } from './app.js';
import { createSocketServer } from './sockets/gateway.js';
import { connectMongo, connectRedis } from './config/database.js';
import { config } from './config/index.js';
import { logger } from './utils/logger.js';

async function main() {
  await connectMongo();
  await connectRedis();

  const app = createApp();
  const server = http.createServer(app);
  const io = createSocketServer(server, config.CORS_ORIGIN);

  server.listen(config.PORT, () => {
    logger.info(`🚀 Smart Campus API listening on :${config.PORT}`);
  });

  // --- Graceful shutdown --------------------------------------------------
  // In-flight requests + socket streams need a chance to finish so kiosks
  // don't see mid-sentence cutoffs during deploys.

  let shuttingDown = false;
  const shutdown = async (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, '🛑 shutting down');

    io.close(() => logger.info('socket server closed'));

    server.close(() => logger.info('http server closed'));

    setTimeout(() => {
      logger.warn('forced exit after 10s');
      process.exit(1);
    }, 10_000).unref();

    // Mongo closes itself on process exit via its driver — no explicit
    // disconnect needed here, and forcing one races in-flight writes.
    process.exit(0);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('unhandledRejection', (err) => logger.error({ err }, 'unhandledRejection'));
  process.on('uncaughtException', (err) => {
    logger.fatal({ err }, 'uncaughtException');
    shutdown('uncaughtException');
  });
}

main().catch((err) => {
  logger.fatal({ err }, 'bootstrap failed');
  process.exit(1);
});
