import { compare } from 'bcryptjs';
import { semearUsuarios, UsuarioSemente } from './seed';

interface Linha extends UsuarioSemente {
  id: number;
}

function prismaEmMemoria() {
  const tabela = new Map<string, Linha>();
  return {
    tabela,
    usuario: {
      upsert: ({
        where,
        create,
        update,
      }: {
        where: { email: string };
        create: UsuarioSemente;
        update: Partial<UsuarioSemente>;
      }) => {
        const atual = tabela.get(where.email);
        tabela.set(
          where.email,
          atual ? { ...atual, ...update } : { ...create, id: tabela.size + 1 },
        );
        return Promise.resolve();
      },
    },
  };
}

describe('semearUsuarios', () => {
  it('cria 3 auditores (Sul, Sudeste, Nordeste) e 1 gestor', async () => {
    const prisma = prismaEmMemoria();
    await semearUsuarios(prisma, 'senha-do-seed-123');
    const linhas = [...prisma.tabela.values()];
    expect(
      linhas
        .filter((u) => u.papel === 'AUDITOR')
        .map((u) => u.regional)
        .sort(),
    ).toEqual(['Nordeste', 'Sudeste', 'Sul']);
    const gestores = linhas.filter((u) => u.papel === 'GESTOR');
    expect(gestores).toHaveLength(1);
    expect(gestores[0].regional).toBeNull();
    expect(linhas).toHaveLength(4);
  });

  it('é idempotente', async () => {
    const prisma = prismaEmMemoria();
    await semearUsuarios(prisma, 'senha-do-seed-123');
    await semearUsuarios(prisma, 'senha-do-seed-123');
    expect(prisma.tabela.size).toBe(4);
  });

  it('guarda só o hash bcrypt da senha', async () => {
    const prisma = prismaEmMemoria();
    await semearUsuarios(prisma, 'senha-do-seed-123');
    for (const u of prisma.tabela.values()) {
      expect(u.senhaHash).not.toContain('senha-do-seed-123');
      expect(await compare('senha-do-seed-123', u.senhaHash)).toBe(true);
    }
  });
});
