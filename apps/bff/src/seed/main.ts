import { PrismaClient } from '@prisma/client';
import { validateEnv } from '../config/env.validation';
import { seedIfEnabled } from './seed';

async function main(): Promise<void> {
  const env = validateEnv(process.env);
  const prisma = new PrismaClient();
  try {
    await seedIfEnabled(prisma, env);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'seed failed');
  process.exit(1);
});
