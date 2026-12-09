import { buildServer } from './api/server';
import { env } from './config/env';
import { logger } from './monitoring/logger';
import { connectDatabase, disconnectDatabase } from './database/prisma';
import { connectRedis, disconnectRedis } from './queues/redis';
import { bootstrapAdmin } from './security/bootstrap';
import { agentRegistry } from './agents/registry/agent-registry';

async function main() {
  logger.info({ env: env.NODE_ENV }, `Starting ${env.APP_NAME}...`);

  // Load agent definitions early (fail-soft but visible).
  agentRegistry.load();
  const agentStatus = agentRegistry.getStatus();
  logger.info(agentStatus, 'Agent registry status');

  await connectDatabase();
  await connectRedis();
  await bootstrapAdmin();

  const app = await buildServer();

  const shutdown = async (signal: string) => {
    logger.info({ signal }, 'Shutting down...');
    try {
      await app.close();
      await disconnectRedis();
      await disconnectDatabase();
      logger.info('Shutdown complete');
      process.exit(0);
    } catch (err) {
      logger.error({ err }, 'Error during shutdown');
      process.exit(1);
    }
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));

  await app.listen({ port: env.PORT, host: env.HOST });
  logger.info({ port: env.PORT, host: env.HOST, docs: `${env.API_BASE_URL}/docs` }, `${env.APP_NAME} is running`);
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err);
  process.exit(1);
});
