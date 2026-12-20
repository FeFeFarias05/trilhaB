import { PrismaClient } from '@prisma/client';
import { semearUsuarios } from './seed';

describe('seed e restrição de papel/regional (Postgres real)', () => {
  const prisma = new PrismaClient();

  beforeAll(async () => {
    await prisma.usuario.deleteMany();
  });

  afterAll(() => prisma.$disconnect());

  it('cria 3 auditores e 1 gestor e é idempotente', async () => {
    await semearUsuarios(prisma, 'senha-do-seed-123');
    await semearUsuarios(prisma, 'senha-do-seed-123');
    const usuarios = await prisma.usuario.findMany();
    expect(usuarios).toHaveLength(4);
    expect(
      usuarios
        .filter((u) => u.papel === 'AUDITOR')
        .map((u) => u.regional)
        .sort(),
    ).toEqual(['Nordeste', 'Sudeste', 'Sul']);
    expect(usuarios.filter((u) => u.papel === 'GESTOR')).toHaveLength(1);
  });

  it('o banco recusa auditor sem regional e gestor com regional', async () => {
    const base = { senhaHash: 'x' };
    await expect(
      prisma.usuario.create({
        data: { ...base, email: 'a@x.test', papel: 'AUDITOR', regional: null },
      }),
    ).rejects.toThrow();
    await expect(
      prisma.usuario.create({
        data: { ...base, email: 'b@x.test', papel: 'AUDITOR', regional: ' ' },
      }),
    ).rejects.toThrow();
    await expect(
      prisma.usuario.create({
        data: { ...base, email: 'c@x.test', papel: 'GESTOR', regional: 'Sul' },
      }),
    ).rejects.toThrow();
  });
});
