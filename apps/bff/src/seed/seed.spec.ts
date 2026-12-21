import { compare } from 'bcryptjs';
import { seedIfEnabled, seedUsers, SeedUser } from './seed';

interface Row extends SeedUser {
  id: number;
}

function inMemoryPrisma() {
  const table = new Map<string, Row>();
  return {
    table,
    user: {
      upsert: ({
        where,
        create,
        update,
      }: {
        where: { email: string };
        create: SeedUser;
        update: Record<string, never>;
      }) => {
        const current = table.get(where.email);
        table.set(
          where.email,
          current
            ? { ...current, ...update }
            : { ...create, id: table.size + 1 },
        );
        return Promise.resolve();
      },
    },
  };
}

describe('seedUsers', () => {
  it('cria 3 auditores (Sul, Sudeste, Nordeste) e 1 gestor', async () => {
    const prisma = inMemoryPrisma();
    await seedUsers(prisma, 'senha-do-seed-123');
    const rows = [...prisma.table.values()];
    expect(
      rows
        .filter((u) => u.role === 'AUDITOR')
        .map((u) => u.region)
        .sort(),
    ).toEqual(['Nordeste', 'Sudeste', 'Sul']);
    const managers = rows.filter((u) => u.role === 'MANAGER');
    expect(managers).toHaveLength(1);
    expect(managers[0].region).toBeNull();
    expect(rows).toHaveLength(4);
  });

  it('é idempotente', async () => {
    const prisma = inMemoryPrisma();
    await seedUsers(prisma, 'senha-do-seed-123');
    await seedUsers(prisma, 'senha-do-seed-123');
    expect(prisma.table.size).toBe(4);
  });

  it('guarda só o hash bcrypt da senha', async () => {
    const prisma = inMemoryPrisma();
    await seedUsers(prisma, 'senha-do-seed-123');
    for (const u of prisma.table.values()) {
      expect(u.passwordHash).not.toContain('senha-do-seed-123');
      expect(await compare('senha-do-seed-123', u.passwordHash)).toBe(true);
    }
  });

  it('não altera o hash de usuário existente numa segunda execução', async () => {
    const prisma = inMemoryPrisma();
    await seedUsers(prisma, 'senha-do-seed-123');
    const before = new Map(
      [...prisma.table].map(([email, u]) => [email, u.passwordHash]),
    );
    await seedUsers(prisma, 'outra-senha-bem-diferente');
    for (const [email, u] of prisma.table) {
      expect(u.passwordHash).toBe(before.get(email));
    }
  });
});

describe('semearSeHabilitado', () => {
  it('não cria nada com o seed desligado', async () => {
    const prisma = inMemoryPrisma();
    await seedIfEnabled(prisma, {
      SEED_ENABLED: false,
      SEED_PASSWORD: 'senha-do-seed-123',
    });
    expect(prisma.table.size).toBe(0);
  });

  it('cria os usuários com o seed ligado', async () => {
    const prisma = inMemoryPrisma();
    await seedIfEnabled(prisma, {
      SEED_ENABLED: true,
      SEED_PASSWORD: 'senha-do-seed-123',
    });
    expect(prisma.table.size).toBe(4);
  });
});
