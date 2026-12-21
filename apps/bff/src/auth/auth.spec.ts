import { ThrottlerStorage, ThrottlerStorageService } from '@nestjs/throttler';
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
import { A_AUDIENCE, BFF_AUDIENCE, TOKEN_ISSUER } from './token-constants';
import { Roles } from './decorators';

const SECRET = 'segredo-de-teste-com-mais-de-32-caracteres!';
const PASSWORD = 'senha-de-teste-123';
const HASH = hashSync(PASSWORD, 4);

const users = [
  {
    id: 'u-sul',
    email: 'auditor.sul@trilha.test',
    passwordHash: HASH,
    role: 'AUDITOR',
    region: 'Sul',
  },
  {
    id: 'u-gestor',
    email: 'gestor@trilha.test',
    passwordHash: HASH,
    role: 'MANAGER',
    region: null,
  },
];

const base64url = (value: object | Buffer): string =>
  Buffer.from(value instanceof Buffer ? value : JSON.stringify(value)).toString(
    'base64url',
  );

function sign(
  payload: Record<string, unknown>,
  secret: string,
  alg: 'HS256' | 'HS512' | 'none' = 'HS256',
): string {
  const body = `${base64url({ alg, typ: 'JWT' })}.${base64url(payload)}`;
  if (alg === 'none') {
    return `${body}.`;
  }
  const hash = alg === 'HS256' ? 'sha256' : 'sha512';
  return `${body}.${base64url(createHmac(hash, secret).update(body).digest())}`;
}

function verifyHS256(token: string, secret: string): Record<string, unknown> {
  const [header, body, signature] = token.split('.');
  const expected = createHmac('sha256', secret)
    .update(`${header}.${body}`)
    .digest('base64url');
  expect(signature).toBe(expected);
  expect(JSON.parse(Buffer.from(header, 'base64url').toString())).toEqual({
    alg: 'HS256',
    typ: 'JWT',
  });
  return JSON.parse(Buffer.from(body, 'base64url').toString()) as Record<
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
        user: {
          findUnique: ({ where }: { where: { email: string } }) =>
            Promise.resolve(users.find((u) => u.email === where.email) ?? null),
        },
      },
    },
  ],
  exports: [PrismaService],
})
class FakePrismaModule {}

@Controller('protected')
class ProtectedController {
  @Get()
  anyRole(): { ok: true } {
    return { ok: true };
  }

  @Get('manager')
  @Roles('MANAGER')
  managerOnly(): { ok: true } {
    return { ok: true };
  }
}

const now = (): number => Math.floor(Date.now() / 1000);
const valid = {
  sub: 'u1',
  role: 'AUDITOR',
  region: 'Sul',
  iss: TOKEN_ISSUER,
  aud: [BFF_AUDIENCE, A_AUDIENCE],
  iat: now(),
  exp: now() + 3600,
};

const logs: string[] = [];

async function createApp(): Promise<{ app: INestApplication; base: string }> {
  Object.assign(process.env, {
    A_API_URL: 'http://a-api:3001',
    JWT_SECRET: SECRET,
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
  const testModule = await Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({
        isGlobal: true,
        ignoreEnvFile: true,
        validate: validateEnv,
      }),
      FakePrismaModule,
      AuthModule,
    ],
    controllers: [ProtectedController, HealthController],
    providers: [
      {
        provide: UpstreamService,
        useValue: { isReachable: () => Promise.resolve(true) },
      },
    ],
  })
    .overrideProvider(ThrottlerStorage)
    .useValue(new ThrottlerStorageService())
    .compile();
  const app = testModule.createNestApplication();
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
    ({ app, base } = await createApp());
  });

  afterAll(async () => {
    jest.restoreAllMocks();
    await app.close();
  });

  const login = (email: string, password: string) =>
    fetch(`${base}/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });

  const protectedRoute = (token?: string, path = '/protected') =>
    fetch(`${base}${path}`, {
      headers: token ? { authorization: `Bearer ${token}` } : {},
    });

  describe('GET /health', () => {
    it('é público', async () => {
      expect((await fetch(`${base}/health`)).status).toBe(200);
    });
  });

  describe('guards', () => {
    it('aceita token válido', async () => {
      expect((await protectedRoute(sign(valid, SECRET))).status).toBe(200);
    });

    it('401 sem token ou com esquema errado', async () => {
      expect((await protectedRoute()).status).toBe(401);
      const response = await fetch(`${base}/protected`, {
        headers: { authorization: `Basic ${sign(valid, SECRET)}` },
      });
      expect(response.status).toBe(401);
    });

    it('401 com cabeçalho de mais de duas partes', async () => {
      const response = await fetch(`${base}/protected`, {
        headers: { authorization: `Bearer ${sign(valid, SECRET)} extra` },
      });
      expect(response.status).toBe(401);
    });

    it('401 com token adulterado', async () => {
      const [header, , signature] = sign(valid, SECRET).split('.');
      const body = base64url({ ...valid, region: 'Nordeste' });
      expect(
        (await protectedRoute(`${header}.${body}.${signature}`)).status,
      ).toBe(401);
      expect((await protectedRoute(sign(valid, `${SECRET}x`))).status).toBe(
        401,
      );
    });

    it('401 com token vencido ou sem exp', async () => {
      expect(
        (await protectedRoute(sign({ ...valid, exp: now() - 10 }, SECRET)))
          .status,
      ).toBe(401);
      expect(
        (await protectedRoute(sign({ ...valid, exp: undefined }, SECRET)))
          .status,
      ).toBe(401);
    });

    it.each([
      ['iss ausente', { iss: undefined }],
      ['iss errado', { iss: 'outro' }],
      ['aud ausente', { aud: undefined }],
      ['aud sem trilha-bff', { aud: [A_AUDIENCE] }],
      ['iat ausente', { iat: undefined }],
      ['iat no futuro', { iat: now() + 3600, exp: now() + 7200 }],
      [
        'iat com mais de 2 horas e exp no futuro',
        { iat: now() - 7260, exp: now() + 3600 },
      ],
    ])('401 com %s', async (_name, extra) => {
      expect(
        (await protectedRoute(sign({ ...valid, ...extra }, SECRET))).status,
      ).toBe(401);
    });

    it('aceita iat de pouco menos de 2 horas e aud só trilha-bff', async () => {
      expect(
        (
          await protectedRoute(
            sign({ ...valid, iat: now() - 7100, aud: BFF_AUDIENCE }, SECRET),
          )
        ).status,
      ).toBe(200);
    });

    it('rejeita alg none e HS512', async () => {
      expect((await protectedRoute(sign(valid, SECRET, 'none'))).status).toBe(
        401,
      );
      expect((await protectedRoute(sign(valid, SECRET, 'HS512'))).status).toBe(
        401,
      );
    });

    it.each([
      ['papel desconhecido', { ...valid, role: 'ADMIN' }],
      ['auditor sem regional', { ...valid, region: undefined }],
      ['auditor com regional vazia', { ...valid, region: '' }],
      ['sem sub', { ...valid, sub: undefined }],
    ])('401 com claims inválidos: %s', async (_name, payload) => {
      expect((await protectedRoute(sign(payload, SECRET))).status).toBe(401);
    });

    it('403 quando o papel não está na lista', async () => {
      const response = await protectedRoute(
        sign(valid, SECRET),
        '/protected/manager',
      );
      expect(response.status).toBe(403);
    });

    it('200 quando o papel está na lista', async () => {
      const token = sign(
        { ...valid, sub: 'g', role: 'MANAGER', region: undefined },
        SECRET,
      );
      expect((await protectedRoute(token, '/protected/manager')).status).toBe(
        200,
      );
    });
  });

  describe('POST /auth/login', () => {
    it('devolve JWT HS256 com sub, papel, regional e exp de 2 horas', async () => {
      const response = await login('auditor.sul@trilha.test', PASSWORD);
      expect(response.status).toBe(200);
      const body = (await response.json()) as Record<string, unknown>;
      expect(Object.keys(body)).toEqual(['accessToken']);
      const payload = verifyHS256(body.accessToken as string, SECRET);
      expect(payload).toMatchObject({
        sub: 'u-sul',
        role: 'AUDITOR',
        region: 'Sul',
        iss: TOKEN_ISSUER,
        aud: [BFF_AUDIENCE, A_AUDIENCE],
      });
      expect(typeof payload.iat).toBe('number');
      expect((payload.exp as number) - (payload.iat as number)).toBe(7200);
    });

    it('token de gestor não tem regional', async () => {
      const response = await login('gestor@trilha.test', PASSWORD);
      const { accessToken } = (await response.json()) as {
        accessToken: string;
      };
      const payload = verifyHS256(accessToken, SECRET);
      expect(payload.role).toBe('MANAGER');
      expect(payload.region).toBeUndefined();
      expect(payload.exp).toBeDefined();
    });

    it('o token emitido é aceito pelos guards', async () => {
      const { accessToken } = (await (
        await login('auditor.sul@trilha.test', PASSWORD)
      ).json()) as { accessToken: string };
      expect((await protectedRoute(accessToken)).status).toBe(200);
    });

    it('senha errada e e-mail inexistente dão o mesmo 401', async () => {
      const wrong = await login('auditor.sul@trilha.test', 'errada-errada-1');
      const missing = await login('ninguem@trilha.test', 'errada-errada-1');
      expect(wrong.status).toBe(401);
      expect(missing.status).toBe(401);
      const a = (await wrong.json()) as { message: string };
      expect(a.message).toBe('credenciais inválidas');
      expect(await missing.json()).toEqual(a);
    });

    it('aceita e-mail com maiúsculas e espaços', async () => {
      const response = await login(' Auditor.Sul@TRILHA.test ', PASSWORD);
      expect(response.status).toBe(200);
    });

    it('rejeita senha com mais de 72 bytes', async () => {
      const response = await login('auditor.sul@trilha.test', 'é'.repeat(40));
      expect(response.status).toBe(400);
    });

    it('rejeita corpo inválido', async () => {
      const response = await fetch(`${base}/auth/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: 'x', password: '', extra: 1 }),
      });
      expect(response.status).toBe(400);
    });

    it('o hash da senha nunca aparece na resposta nem nos logs', async () => {
      const responses = await Promise.all([
        login('auditor.sul@trilha.test', PASSWORD),
        login('auditor.sul@trilha.test', 'errada-errada-1'),
        login('ninguem@trilha.test', PASSWORD),
      ]);
      const texts = await Promise.all(responses.map((r) => r.text()));
      for (const text of [...texts, ...logs]) {
        expect(text).not.toContain(HASH);
        expect(text).not.toContain('passwordHash');
        expect(text).not.toContain(PASSWORD);
      }
    });
  });
});

describe('limite de tentativas', () => {
  let app: INestApplication;
  let base: string;

  beforeAll(async () => {
    ({ app, base } = await createApp());
  });

  afterAll(async () => {
    await app.close();
  });

  const login = (email: string, password: string) =>
    fetch(`${base}/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });

  it('cada e-mail tem seu orçamento de 10 por minuto e só o login é limitado', async () => {
    const statusOf = async (email: string): Promise<number[]> => {
      const status: number[] = [];
      for (let i = 0; i < 11; i++) {
        status.push((await login(email, 'x')).status);
      }
      return status;
    };
    const a = await statusOf('ninguem@trilha.test');
    expect(a.slice(0, 10).every((s) => s === 401)).toBe(true);
    expect(a[10]).toBe(429);
    const b = await statusOf('outro@trilha.test');
    expect(b.slice(0, 10).every((s) => s === 401)).toBe(true);
    expect(b[10]).toBe(429);
    expect((await login(' NINGUEM@trilha.test', 'x')).status).toBe(429);
    for (let i = 0; i < 15; i++) {
      expect((await fetch(`${base}/health`)).status).toBe(200);
    }
  });
});
