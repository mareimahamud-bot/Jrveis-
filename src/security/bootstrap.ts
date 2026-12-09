import { prisma } from '../database/prisma';
import { env } from '../config/env';
import { hashPassword } from './password';
import { logger } from '../monitoring/logger';

export async function bootstrapAdmin(): Promise<void> {
  const adminCount = await prisma.user.count({ where: { role: 'ADMIN' } });
  if (adminCount > 0) return;

  const email = env.BOOTSTRAP_ADMIN_EMAIL.toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    logger.warn({ email }, 'Bootstrap admin email exists but is not admin; skipping bootstrap');
    return;
  }

  const passwordHash = await hashPassword(env.BOOTSTRAP_ADMIN_PASSWORD);
  await prisma.user.create({
    data: {
      email,
      name: env.BOOTSTRAP_ADMIN_NAME,
      passwordHash,
      role: 'ADMIN',
      status: 'ACTIVE',
    },
  });

  logger.warn(
    { email },
    'Bootstrap admin user created. CHANGE BOOTSTRAP_ADMIN_PASSWORD and rotate credentials immediately after first login.',
  );
}
