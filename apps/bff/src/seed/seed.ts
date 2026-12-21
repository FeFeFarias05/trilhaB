import { hash } from 'bcryptjs';

export interface SeedUser {
  email: string;
  passwordHash: string;
  role: 'AUDITOR' | 'MANAGER';
  region: string | null;
}

export interface SeedTarget {
  user: {
    upsert(args: {
      where: { email: string };
      create: SeedUser;
      update: Record<string, never>;
    }): Promise<unknown>;
  };
}

const USERS: Pick<SeedUser, 'email' | 'role' | 'region'>[] = [
  { email: 'auditor.sul@trilha.test', role: 'AUDITOR', region: 'Sul' },
  {
    email: 'auditor.sudeste@trilha.test',
    role: 'AUDITOR',
    region: 'Sudeste',
  },
  {
    email: 'auditor.nordeste@trilha.test',
    role: 'AUDITOR',
    region: 'Nordeste',
  },
  { email: 'gestor@trilha.test', role: 'MANAGER', region: null },
];

export async function seedUsers(
  target: SeedTarget,
  password: string,
): Promise<void> {
  for (const user of USERS) {
    const { email: raw, ...data } = user;
    const email = raw.trim().toLowerCase();
    const complete = { ...data, passwordHash: await hash(password, 10) };
    await target.user.upsert({
      where: { email },
      create: { email, ...complete },
      update: {},
    });
  }
}

export async function seedIfEnabled(
  target: SeedTarget,
  env: { SEED_ENABLED: boolean; SEED_PASSWORD?: string },
): Promise<void> {
  if (env.SEED_ENABLED && env.SEED_PASSWORD) {
    await seedUsers(target, env.SEED_PASSWORD);
  }
}
