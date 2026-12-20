import { hash } from 'bcryptjs';

export interface UsuarioSemente {
  email: string;
  senhaHash: string;
  papel: 'AUDITOR' | 'GESTOR';
  regional: string | null;
}

export interface AlvoDaSemente {
  usuario: {
    upsert(args: {
      where: { email: string };
      create: UsuarioSemente;
      update: Record<string, never>;
    }): Promise<unknown>;
  };
}

const USUARIOS: Pick<UsuarioSemente, 'email' | 'papel' | 'regional'>[] = [
  { email: 'auditor.sul@trilha.test', papel: 'AUDITOR', regional: 'Sul' },
  {
    email: 'auditor.sudeste@trilha.test',
    papel: 'AUDITOR',
    regional: 'Sudeste',
  },
  {
    email: 'auditor.nordeste@trilha.test',
    papel: 'AUDITOR',
    regional: 'Nordeste',
  },
  { email: 'gestor@trilha.test', papel: 'GESTOR', regional: null },
];

export async function semearUsuarios(
  alvo: AlvoDaSemente,
  senha: string,
): Promise<void> {
  for (const usuario of USUARIOS) {
    const { email: bruto, ...dados } = usuario;
    const email = bruto.trim().toLowerCase();
    const completo = { ...dados, senhaHash: await hash(senha, 10) };
    await alvo.usuario.upsert({
      where: { email },
      create: { email, ...completo },
      update: {},
    });
  }
}

export async function semearSeHabilitado(
  alvo: AlvoDaSemente,
  env: { SEED_ENABLED: boolean; SEED_PASSWORD?: string },
): Promise<void> {
  if (env.SEED_ENABLED && env.SEED_PASSWORD) {
    await semearUsuarios(alvo, env.SEED_PASSWORD);
  }
}
