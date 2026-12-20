import { PrismaClient } from '@prisma/client';
import { validateEnv } from '../config/env.validation';
import { semearSeHabilitado } from './seed';

async function main(): Promise<void> {
  const env = validateEnv(process.env);
  const prisma = new PrismaClient();
  try {
    await semearSeHabilitado(prisma, env);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((erro: unknown) => {
  console.error(erro instanceof Error ? erro.message : 'falha no seed');
  process.exit(1);
});
