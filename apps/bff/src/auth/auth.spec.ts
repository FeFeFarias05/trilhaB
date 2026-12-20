import {
  Controller,
  Get,
  Global,
  INestApplication,
  Logger,
  Module,
  ValidationPipe,
} from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { createHmac } from 'node:crypto';
import { hashSync } from 'bcryptjs';
import { validateEnv } from '../config/env.validation';
import { HealthController } from '../health/health.controller';
import { UpstreamService } from '../health/upstream.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuthModule } from './auth.module';
import { AUDIENCIA_A, AUDIENCIA_BFF, EMISSOR_TOKEN } from './constantes-token';
import { Papeis } from './decorators';

const SEGREDO = 'segredo-de-teste-com-mais-de-32-caracteres!';
const SENHA = 'senha-de-teste-123';
const HASH = hashSync(SENHA, 4);

const usuarios = [
  {
    id: 'u-sul',
    email: 'auditor.sul@trilha.test',
    senhaHash: HASH,
    papel: 'AUDITOR',
    regional: 'Sul',
  },
  {
    id: 'u-gestor',
    email: 'gestor@trilha.test',
    senhaHash: HASH,
    papel: 'GESTOR',
    regional: null,
  },
];

const base64url = (valor: object | Buffer): string =>
  Buffer.from(valor instanceof Buffer ? valor : JSON.stringify(valor)).toString(
    'base64url',
  );

function assinar(
  payload: Record<string, unknown>,
  segredo: string,
  alg: 'HS256' | 'HS512' | 'none' = 'HS256',
): string {
  const corpo = `${base64url({ alg, typ: 'JWT' })}.${base64url(payload)}`;
  if (alg === 'none') {
    return `${corpo}.`;
  }
  const hash = alg === 'HS256' ? 'sha256' : 'sha512';
  return `${corpo}.${base64url(createHmac(hash, segredo).update(corpo).digest())}`;
}

function verificarHS256(
  token: string,
  segredo: string,
): Record<string, unknown> {
  const [cabecalho, corpo, assinatura] = token.split('.');
  const esperada = createHmac('sha256', segredo)
    .update(`${cabecalho}.${corpo}`)
    .digest('base64url');
  expect(assinatura).toBe(esperada);
  expect(JSON.parse(Buffer.from(cabecalho, 'base64url').toString())).toEqual({
    alg: 'HS256',
    typ: 'JWT',
  });
  return JSON.parse(Buffer.from(corpo, 'base64url').toString()) as Record<
    string,
    unknown
  >;
}

@Global()
@Module({
  providers: [
    {
      provide: PrismaService,
      useValue: {
        usuario: {
          findUnique: ({ where }: { where: { email: string } }) =>
            Promise.resolve(
              usuarios.find((u) => u.email === where.email) ?? null,
            ),
        },
      },
    },
  ],
  exports: [PrismaService],
})
class PrismaFalsoModule {}

@Controller('protegida')
class ProtegidaController {
  @Get()
  qualquer(): { ok: true } {
    return { ok: true };
  }

  @Get('gestor')
  @Papeis('GESTOR')
  soGestor(): { ok: true } {
    return { ok: true };
  }
}

const agora = (): number => Math.floor(Date.now() / 1000);
const valido = {
  sub: 'u1',
  papel: 'AUDITOR',
  regional: 'Sul',
  iss: EMISSOR_TOKEN,
  aud: [AUDIENCIA_BFF, AUDIENCIA_A],
  iat: agora(),
  exp: agora() + 3600,
};

const logs: string[] = [];

async function criarApp(): Promise<{ app: INestApplication; base: string }> {
  Object.assign(process.env, {
    A_API_URL: 'http://a-api:3001',
    JWT_SECRET: SEGREDO,
    SEED_ENABLED: 'true',
    SEED_PASSWORD: 'senha-do-seed-123',
    DATABASE_URL: 'postgresql://u:p@db:5432/d?schema=bff',
  });
  delete process.env.JWT_EXPIRES_IN;
  jest
    .spyOn(Logger.prototype, 'log')
    .mockImplementation((m: unknown) => void logs.push(String(m)));
  jest
    .spyOn(Logger.prototype, 'error')
    .mockImplementation((m: unknown) => void logs.push(String(m)));
  const modulo = await Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({
        isGlobal: true,
        ignoreEnvFile: true,
        validate: validateEnv,
      }),
      PrismaFalsoModule,
      AuthModule,
    ],
    controllers: [ProtegidaController, HealthController],
    providers: [
      {
        provide: UpstreamService,
        useValue: { isReachable: () => Promise.resolve(true) },
      },
    ],
  }).compile();
  const app = modulo.createNestApplication();
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await app.listen(0);
  return { app, base: await app.getUrl() };
}

describe('autenticação', () => {
  let app: INestApplication;
  let base: string;

  beforeAll(async () => {
    ({ app, base } = await criarApp());
  });

  afterAll(async () => {
    jest.restoreAllMocks();
    await app.close();
  });

  const login = (email: string, senha: string) =>
    fetch(`${base}/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, senha }),
    });

  const protegida = (token?: string, caminho = '/protegida') =>
    fetch(`${base}${caminho}`, {
      headers: token ? { authorization: `Bearer ${token}` } : {},
    });

  describe('GET /health', () => {
    it('é público', async () => {
      expect((await fetch(`${base}/health`)).status).toBe(200);
    });
  });

  describe('guards', () => {
    it('aceita token válido', async () => {
      expect((await protegida(assinar(valido, SEGREDO))).status).toBe(200);
    });

    it('401 sem token ou com esquema errado', async () => {
      expect((await protegida()).status).toBe(401);
      const resposta = await fetch(`${base}/protegida`, {
        headers: { authorization: `Basic ${assinar(valido, SEGREDO)}` },
      });
      expect(resposta.status).toBe(401);
    });

    it('401 com cabeçalho de mais de duas partes', async () => {
      const resposta = await fetch(`${base}/protegida`, {
        headers: { authorization: `Bearer ${assinar(valido, SEGREDO)} extra` },
      });
      expect(resposta.status).toBe(401);
    });

    it('401 com token adulterado', async () => {
      const [cabecalho, , assinatura] = assinar(valido, SEGREDO).split('.');
      const corpo = base64url({ ...valido, regional: 'Nordeste' });
      expect(
        (await protegida(`${cabecalho}.${corpo}.${assinatura}`)).status,
      ).toBe(401);
      expect((await protegida(assinar(valido, `${SEGREDO}x`))).status).toBe(
        401,
      );
    });

    it('401 com token vencido ou sem exp', async () => {
      expect(
        (await protegida(assinar({ ...valido, exp: agora() - 10 }, SEGREDO)))
          .status,
      ).toBe(401);
      expect(
        (await protegida(assinar({ ...valido, exp: undefined }, SEGREDO)))
          .status,
      ).toBe(401);
    });

    it.each([
      ['iss ausente', { iss: undefined }],
      ['iss errado', { iss: 'outro' }],
      ['aud ausente', { aud: undefined }],
      ['aud sem trilha-bff', { aud: [AUDIENCIA_A] }],
      ['iat ausente', { iat: undefined }],
      ['iat no futuro', { iat: agora() + 3600, exp: agora() + 7200 }],
      [
        'iat com mais de 2 horas e exp no futuro',
        { iat: agora() - 7260, exp: agora() + 3600 },
      ],
    ])('401 com %s', async (_nome, extra) => {
      expect(
        (await protegida(assinar({ ...valido, ...extra }, SEGREDO))).status,
      ).toBe(401);
    });

    it('aceita iat de pouco menos de 2 horas e aud só trilha-bff', async () => {
      expect(
        (
          await protegida(
            assinar(
              { ...valido, iat: agora() - 7100, aud: AUDIENCIA_BFF },
              SEGREDO,
            ),
          )
        ).status,
      ).toBe(200);
    });

    it('rejeita alg none e HS512', async () => {
      expect((await protegida(assinar(valido, SEGREDO, 'none'))).status).toBe(
        401,
      );
      expect((await protegida(assinar(valido, SEGREDO, 'HS512'))).status).toBe(
        401,
      );
    });

    it.each([
      ['papel desconhecido', { ...valido, papel: 'ADMIN' }],
      ['auditor sem regional', { ...valido, regional: undefined }],
      ['auditor com regional vazia', { ...valido, regional: '' }],
      ['sem sub', { ...valido, sub: undefined }],
    ])('401 com claims inválidos: %s', async (_nome, payload) => {
      expect((await protegida(assinar(payload, SEGREDO))).status).toBe(401);
    });

    it('403 quando o papel não está na lista', async () => {
      const resposta = await protegida(
        assinar(valido, SEGREDO),
        '/protegida/gestor',
      );
      expect(resposta.status).toBe(403);
    });

    it('200 quando o papel está na lista', async () => {
      const token = assinar(
        { ...valido, sub: 'g', papel: 'GESTOR', regional: undefined },
        SEGREDO,
      );
      expect((await protegida(token, '/protegida/gestor')).status).toBe(200);
    });
  });

  describe('POST /auth/login', () => {
    it('devolve JWT HS256 com sub, papel, regional e exp de 2 horas', async () => {
      const resposta = await login('auditor.sul@trilha.test', SENHA);
      expect(resposta.status).toBe(200);
      const corpo = (await resposta.json()) as Record<string, unknown>;
      expect(Object.keys(corpo)).toEqual(['accessToken']);
      const payload = verificarHS256(corpo.accessToken as string, SEGREDO);
      expect(payload).toMatchObject({
        sub: 'u-sul',
        papel: 'AUDITOR',
        regional: 'Sul',
        iss: EMISSOR_TOKEN,
        aud: [AUDIENCIA_BFF, AUDIENCIA_A],
      });
      expect(typeof payload.iat).toBe('number');
      expect((payload.exp as number) - (payload.iat as number)).toBe(7200);
    });

    it('token de gestor não tem regional', async () => {
      const resposta = await login('gestor@trilha.test', SENHA);
      const { accessToken } = (await resposta.json()) as {
        accessToken: string;
      };
      const payload = verificarHS256(accessToken, SEGREDO);
      expect(payload.papel).toBe('GESTOR');
      expect(payload.regional).toBeUndefined();
      expect(payload.exp).toBeDefined();
    });

    it('o token emitido é aceito pelos guards', async () => {
      const { accessToken } = (await (
        await login('auditor.sul@trilha.test', SENHA)
      ).json()) as { accessToken: string };
      expect((await protegida(accessToken)).status).toBe(200);
    });

    it('senha errada e e-mail inexistente dão o mesmo 401', async () => {
      const errada = await login('auditor.sul@trilha.test', 'errada-errada-1');
      const inexistente = await login('ninguem@trilha.test', 'errada-errada-1');
      expect(errada.status).toBe(401);
      expect(inexistente.status).toBe(401);
      const a = (await errada.json()) as { message: string };
      expect(a.message).toBe('credenciais inválidas');
      expect(await inexistente.json()).toEqual(a);
    });

    it('aceita e-mail com maiúsculas e espaços', async () => {
      const resposta = await login(' Auditor.Sul@TRILHA.test ', SENHA);
      expect(resposta.status).toBe(200);
    });

    it('rejeita senha com mais de 72 bytes', async () => {
      const resposta = await login('auditor.sul@trilha.test', 'é'.repeat(40));
      expect(resposta.status).toBe(400);
    });

    it('rejeita corpo inválido', async () => {
      const resposta = await fetch(`${base}/auth/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: 'x', senha: '', extra: 1 }),
      });
      expect(resposta.status).toBe(400);
    });

    it('o hash da senha nunca aparece na resposta nem nos logs', async () => {
      const respostas = await Promise.all([
        login('auditor.sul@trilha.test', SENHA),
        login('auditor.sul@trilha.test', 'errada-errada-1'),
        login('ninguem@trilha.test', SENHA),
      ]);
      const textos = await Promise.all(respostas.map((r) => r.text()));
      for (const texto of [...textos, ...logs]) {
        expect(texto).not.toContain(HASH);
        expect(texto).not.toContain('senhaHash');
        expect(texto).not.toContain(SENHA);
      }
    });
  });
});

describe('limite de tentativas', () => {
  let app: INestApplication;
  let base: string;

  beforeAll(async () => {
    ({ app, base } = await criarApp());
  });

  afterAll(async () => {
    await app.close();
  });

  const login = (email: string, senha: string) =>
    fetch(`${base}/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, senha }),
    });

  it('cada e-mail tem seu orçamento de 10 por minuto e só o login é limitado', async () => {
    const statusDe = async (email: string): Promise<number[]> => {
      const status: number[] = [];
      for (let i = 0; i < 11; i++) {
        status.push((await login(email, 'x')).status);
      }
      return status;
    };
    const a = await statusDe('ninguem@trilha.test');
    expect(a.slice(0, 10).every((s) => s === 401)).toBe(true);
    expect(a[10]).toBe(429);
    const b = await statusDe('outro@trilha.test');
    expect(b.slice(0, 10).every((s) => s === 401)).toBe(true);
    expect(b[10]).toBe(429);
    expect((await login(' NINGUEM@trilha.test', 'x')).status).toBe(429);
    for (let i = 0; i < 15; i++) {
      expect((await fetch(`${base}/health`)).status).toBe(200);
    }
  });
});
