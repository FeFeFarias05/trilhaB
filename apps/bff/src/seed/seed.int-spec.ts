import { PrismaClient } from '@prisma/client';
import { seedUsers } from './seed';

describe('seed e restrição de papel/regional (Postgres real)', () => {
  const prisma = new PrismaClient();

  beforeAll(async () => {
    await prisma.user.deleteMany();
  });

  afterAll(() => prisma.$disconnect());

  it('cria 3 auditores e 1 gestor e é idempotente', async () => {
    await seedUsers(prisma, 'senha-do-seed-123');
    await seedUsers(prisma, 'senha-do-seed-123');
    const users = await prisma.user.findMany();
    expect(users).toHaveLength(4);
    expect(
      users
        .filter((u) => u.role === 'AUDITOR')
        .map((u) => u.region)
        .sort(),
    ).toEqual(['Nordeste', 'Sudeste', 'Sul']);
    expect(users.filter((u) => u.role === 'MANAGER')).toHaveLength(1);
  });

  it('o banco recusa auditor sem regional e gestor com regional', async () => {
    const base = { passwordHash: 'x' };
    await expect(
      prisma.user.create({
        data: { ...base, email: 'a@x.test', role: 'AUDITOR', region: null },
      }),
    ).rejects.toThrow();
    await expect(
      prisma.user.create({
        data: { ...base, email: 'b@x.test', role: 'AUDITOR', region: ' ' },
      }),
    ).rejects.toThrow();
    await expect(
      prisma.user.create({
        data: { ...base, email: 'c@x.test', role: 'MANAGER', region: 'Sul' },
      }),
    ).rejects.toThrow();
  });
});
