import {
  Global,
  INestApplication,
  Logger,
  Module,
  ValidationPipe,
} from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { AClientModule } from '../a-client/a-client.module';
import { AuthModule } from '../auth/auth.module';
import { validateEnv } from '../config/env.validation';
import { PrismaService } from '../prisma/prisma.service';
import { DecisionsController } from './decisions.controller';

const findUsers = jest.fn<
  Promise<{ id: string; email: string }[]>,
  unknown[]
>();
const SECRET = 'segredo-de-teste-com-mais-de-32-caracteres!';
const API = 'http://a-api:3001';
const JUSTIFICATION = 'justificativa com tamanho suficiente';

@Global()
@Module({
  providers: [
    {
      provide: PrismaService,
      useValue: {
        user: { findMany: (...args: unknown[]) => findUsers(...args) },
      },
    },
  ],
  exports: [PrismaService],
})
class FakePrismaModule {}

const publicDecision = {
  action: 'REJECT',
  reason: 'OTHER',
  comment: JUSTIFICATION,
  decidedAt: '2026-12-20T10:00:00.000Z',
};
const decision = { ...publicDecision, decider: 'u1' };
const decisionWithEmail = {
  ...publicDecision,
  decider: 'auditor.sul@trilha.test',
};
const result = (regionCode = 'Sul') => ({
  id: 7,
  regionCode,
  status: 'REJECTED',
  decision,
});
const history = (regionCode = 'Sul') => ({
  id: 7,
  regionCode,
  status: 'REJECTED',
  decisions: [decision],
});
const valid = {
  action: 'REJECT',
  expectedStatus: 'OPEN',
  reason: 'OTHER',
  comment: JUSTIFICATION,
};

interface Call {
  url: URL;
  method: string;
  authorization: string | null;
  body: unknown;
}

describe('decisões no BFF', () => {
  let app: INestApplication;
  let base: string;
  let jwt: JwtService;
  const calls: Call[] = [];
  let response: () => Promise<Response>;
  const fetchReal = globalThis.fetch;

  beforeAll(async () => {
    Object.assign(process.env, {
      A_API_URL: API,
      JWT_SECRET: SECRET,
      SEED_ENABLED: 'false',
      DATABASE_URL: 'postgresql://u:p@db:5432/d?schema=bff',
    });
    for (const level of ['log', 'error', 'warn', 'debug', 'verbose'] as const) {
      jest.spyOn(Logger.prototype, level).mockImplementation(() => undefined);
    }
    jest.spyOn(Logger, 'error').mockImplementation(() => undefined);
    jest.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      if (url.origin !== API) {
        return fetchReal(input, init);
      }
      calls.push({
        url,
        method: init?.method ?? 'GET',
        authorization: new Headers(init?.headers).get('authorization'),
        body:
          typeof init?.body === 'string'
            ? (JSON.parse(init.body) as unknown)
            : undefined,
      });
      return response();
    });
    const testModule = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          validate: validateEnv,
        }),
        FakePrismaModule,
        AuthModule,
        AClientModule,
      ],
      controllers: [DecisionsController],
    }).compile();
    app = testModule.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.listen(0);
    base = await app.getUrl();
    jwt = testModule.get(JwtService);
  });

  afterAll(async () => {
    jest.restoreAllMocks();
    await app.close();
  });

  beforeEach(() => {
    findUsers.mockReset();
    findUsers.mockResolvedValue([
      { id: 'u1', email: 'auditor.sul@trilha.test' },
    ]);
    calls.length = 0;
    response = () => Promise.resolve(Response.json(result(), { status: 201 }));
  });

  const token = (role: 'AUDITOR' | 'MANAGER', region?: string) =>
    jwt.signAsync({ sub: 'u1', role, ...(region && { region }) });

  const post = async (path: string, body: unknown, t?: string) =>
    fetchReal(`${base}${path}`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(t && { authorization: `Bearer ${t}` }),
      },
      body: JSON.stringify(body),
    });

  const fetchList = (path: string, t?: string) =>
    fetchReal(`${base}${path}`, {
      headers: t ? { authorization: `Bearer ${t}` } : {},
    });

  it('auditor decide: repassa corpo e token e devolve o resultado', async () => {
    const t = await token('AUDITOR', 'Sul');
    const res = await post('/exceptions/7/decisions', valid, t);
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({
      ...result(),
      decision: decisionWithEmail,
    });
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({
      method: 'POST',
      authorization: `Bearer ${t}`,
      body: valid,
    });
    expect(calls[0].url.pathname).toBe('/exceptions/7/decisions');
  });

  it('gestor recebe 403 e a API não é chamada', async () => {
    const res = await post(
      '/exceptions/7/decisions',
      valid,
      await token('MANAGER'),
    );
    expect(res.status).toBe(403);
    expect(calls).toHaveLength(0);
  });

  it('sem token responde 401', async () => {
    expect((await post('/exceptions/7/decisions', valid)).status).toBe(401);
    expect((await fetchList('/exceptions/7/decisions')).status).toBe(401);
    expect(calls).toHaveLength(0);
  });

  it.each([
    ['id não numérico', '/exceptions/abc/decisions', valid],
    [
      'ação desconhecida',
      '/exceptions/7/decisions',
      { ...valid, action: 'DELETE' },
    ],
    [
      'motivo fora da lista',
      '/exceptions/7/decisions',
      { ...valid, reason: 'X' },
    ],
    [
      'campo desconhecido',
      '/exceptions/7/decisions',
      { ...valid, decider: 'outro' },
    ],
    [
      'rejeitar sem motivo',
      '/exceptions/7/decisions',
      { ...valid, reason: undefined },
    ],
    [
      'rejeitar com comentário curto',
      '/exceptions/7/decisions',
      { ...valid, comment: 'curto' },
    ],
    [
      'aprovar com motivo',
      '/exceptions/7/decisions',
      { action: 'APPROVE', expectedStatus: 'OPEN', reason: 'OTHER' },
    ],
    [
      'reabrir sem comentário',
      '/exceptions/7/decisions',
      { action: 'REOPEN', expectedStatus: 'APPROVED' },
    ],
    [
      'comentário longo',
      '/exceptions/7/decisions',
      { ...valid, comment: 'x'.repeat(501) },
    ],
  ])('%s responde 400 sem chamar a API', async (_name, path, body) => {
    const res = await post(path, body, await token('AUDITOR', 'Sul'));
    expect(res.status).toBe(400);
    expect(calls).toHaveLength(0);
  });

  it.each([400, 404, 409])(
    'repassa %i da API com a mesma mensagem',
    async (status) => {
      response = () =>
        Promise.resolve(
          Response.json(
            { statusCode: status, message: 'mensagem da API' },
            { status },
          ),
        );
      const res = await post(
        '/exceptions/7/decisions',
        valid,
        await token('AUDITOR', 'Sul'),
      );
      expect(res.status).toBe(status);
      expect(await res.json()).toMatchObject({ message: 'mensagem da API' });
    },
  );

  it.each([
    ['500 da API', () => Promise.resolve(new Response('x', { status: 500 }))],
    ['401 da API', () => Promise.resolve(new Response('x', { status: 401 }))],
    [
      'corpo sem forma',
      () => Promise.resolve(Response.json({ id: 7 }, { status: 201 })),
    ],
    ['falha de rede', () => Promise.reject(new Error('rede'))],
    [
      'regional diferente',
      () => Promise.resolve(Response.json(result('Nordeste'), { status: 201 })),
    ],
  ])('%s vira 502', async (_name, failure) => {
    response = failure;
    const res = await post(
      '/exceptions/7/decisions',
      valid,
      await token('AUDITOR', 'Sul'),
    );
    expect(res.status).toBe(502);
    expect(JSON.stringify(await res.json())).not.toContain('Nordeste');
  });

  it.each([
    ['decisions não é lista', { ...history(), decisions: {} }],
    [
      'item sem ação',
      {
        ...history(),
        decisions: [{ decidedAt: 'x', reason: null, comment: null }],
      },
    ],
  ])('histórico inválido (%s) vira 502', async (_name, body) => {
    response = () => Promise.resolve(Response.json(body));
    expect(
      (await fetchList('/exceptions/7/decisions', await token('MANAGER')))
        .status,
    ).toBe(502);
  });

  it('decisor sem usuário no BFF vem nulo e a busca usa só ids únicos', async () => {
    findUsers.mockResolvedValue([]);
    response = () =>
      Promise.resolve(
        Response.json({ ...history(), decisions: [decision, decision] }),
      );
    const res = await fetchList(
      '/exceptions/7/decisions',
      await token('MANAGER'),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { decisions: { decider: unknown }[] };
    expect(body.decisions.map((d) => d.decider)).toEqual([null, null]);
    expect(findUsers).toHaveBeenCalledWith({
      where: { id: { in: ['u1'] } },
      select: { id: true, email: true },
    });
  });

  it('decisão sem decisor da API vira 502', async () => {
    response = () =>
      Promise.resolve(
        Response.json(
          { ...result(), decision: publicDecision },
          { status: 201 },
        ),
      );
    const res = await post(
      '/exceptions/7/decisions',
      valid,
      await token('AUDITOR', 'Sul'),
    );
    expect(res.status).toBe(502);
  });

  it('histórico repassa 404 da API', async () => {
    response = () =>
      Promise.resolve(
        Response.json(
          { statusCode: 404, message: 'exceção não encontrada' },
          { status: 404 },
        ),
      );
    const res = await fetchList(
      '/exceptions/7/decisions',
      await token('AUDITOR', 'Sul'),
    );
    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({
      message: 'exceção não encontrada',
    });
  });

  it('histórico: auditor e gestor leem; regional diferente vira 502 para auditor', async () => {
    response = () => Promise.resolve(Response.json(history()));
    const auditor = await fetchList(
      '/exceptions/7/decisions',
      await token('AUDITOR', 'Sul'),
    );
    expect(auditor.status).toBe(200);
    expect(await auditor.json()).toEqual({
      ...history(),
      decisions: [decisionWithEmail],
    });
    response = () => Promise.resolve(Response.json(history('Nordeste')));
    expect(
      (await fetchList('/exceptions/7/decisions', await token('MANAGER')))
        .status,
    ).toBe(200);
    expect(
      (
        await fetchList(
          '/exceptions/7/decisions',
          await token('AUDITOR', 'Sul'),
        )
      ).status,
    ).toBe(502);
    expect(
      calls.every(
        (c) =>
          c.method === 'GET' && c.url.pathname === '/exceptions/7/decisions',
      ),
    ).toBe(true);
  });
});
