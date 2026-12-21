import {
  Global,
  INestApplication,
  Logger,
  Module,
  ValidationPipe,
} from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { AClientModule } from '../a-client/a-client.module';
import { AuthModule } from '../auth/auth.module';
import { validateEnv } from '../config/env.validation';
import { PrismaService } from '../prisma/prisma.service';
import { ExceptionsController } from './exceptions.controller';

const SECRET = 'segredo-de-teste-com-mais-de-32-caracteres!';
const API = 'http://a-api:3001';
const MESSAGE = 'serviço de auditoria indisponível';

@Global()
@Module({
  providers: [{ provide: PrismaService, useValue: {} }],
  exports: [PrismaService],
})
class FakePrismaModule {}

const exc = (id: number, contractCode: string, extra: object = {}) => ({
  id,
  contractCode,
  regionCode: 'Sul',
  movementId: id * 10,
  code: 'E1',
  severity: 'HIGH',
  direction: null,
  chargedAmount: '10.00',
  dueAmount: null,
  difference: null,
  status: 'OPEN',
  obsolete: false,
  calculationMemo: { rule: 'x' },
  ...extra,
});

const pendingRow = (id: number, contractCode: string, extra: object = {}) => ({
  id,
  contractCode,
  regionCode: 'Sul',
  movementId: id * 10,
  miroDocNumber: '5100',
  line: 1,
  measurementRefId: null,
  reason: 'NO_PRICE_IN_FORCE',
  ...extra,
});

interface Call {
  url: URL;
  authorization: string | null;
}

describe('GET /exceptions e GET /pending-items', () => {
  let app: INestApplication;
  let base: string;
  let jwt: JwtService;
  const calls: Call[] = [];
  const logs: string[] = [];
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
      jest
        .spyOn(Logger.prototype, level)
        .mockImplementation(
          (...m: unknown[]) => void logs.push(m.map(String).join(' ')),
        );
    }
    jest.spyOn(Logger, 'error').mockImplementation(() => undefined);
    jest.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      if (url.origin !== API) {
        return fetchReal(input, init);
      }
      calls.push({
        url,
        authorization: new Headers(init?.headers).get('authorization'),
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
      controllers: [ExceptionsController],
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
    calls.length = 0;
    logs.length = 0;
    response = () => Promise.resolve(Response.json([]));
  });

  const token = (role: 'AUDITOR' | 'MANAGER', region?: string) =>
    jwt.signAsync({ sub: 'u1', role, ...(region && { region }) });

  const callApi = (path: string, t?: string) =>
    fetchReal(`${base}${path}`, {
      headers: t ? { authorization: `Bearer ${t}` } : {},
    });

  describe.each([
    ['/exceptions', '/exceptions', exc],
    ['/pending-items', '/pending-items', pendingRow],
  ])('%s', (route, routeA, factory) => {
    it('auditor: repassa o token, não envia regionCode e devolve o que a API devolveu na mesma ordem', async () => {
      const items = [
        factory(3, 'C-002'),
        factory(1, 'C-005'),
        factory(2, 'C-002'),
      ];
      response = () => Promise.resolve(Response.json(items));
      const t = await token('AUDITOR', 'Sul');
      const res = await callApi(`${route}?contractCode=C-002`, t);
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual(items);
      expect(calls).toHaveLength(1);
      expect(calls[0].url.pathname).toBe(routeA);
      expect(calls[0].url.searchParams.get('regionCode')).toBeNull();
      expect(calls[0].url.searchParams.get('contractCode')).toBe('C-002');
      expect(calls[0].authorization).toBe(`Bearer ${t}`);
    });

    it('auditor enviando regionCode recebe 400 e a API não é chamada', async () => {
      const t = await token('AUDITOR', 'Sul');
      for (const r of ['Nordeste', 'Sul']) {
        const res = await callApi(`${route}?regionCode=${r}`, t);
        expect(res.status).toBe(400);
      }
      expect(calls).toHaveLength(0);
    });

    it('auditor: item de outra regional na resposta vira 502 sem dados', async () => {
      response = () =>
        Promise.resolve(
          Response.json([
            factory(1, 'C-002', { regionCode: 'Sul' }),
            factory(2, 'C-001', { regionCode: 'Nordeste' }),
          ]),
        );
      const res = await callApi(route, await token('AUDITOR', 'Sul'));
      const body = await res.text();
      expect(res.status).toBe(502);
      expect(body).toContain(MESSAGE);
      expect(body).not.toContain('C-001');
      expect(body).not.toContain('C-002');
    });

    it('auditor: item sem regionCode ou com regionCode inválido vira 502 sem dados', async () => {
      const t = await token('AUDITOR', 'Sul');
      for (const item of [
        { ...factory(2, 'C-002'), regionCode: undefined },
        factory(2, 'C-002', { regionCode: 5 }),
        factory(2, 'C-002', { regionCode: null }),
      ]) {
        response = () =>
          Promise.resolve(Response.json([factory(1, 'C-002'), item]));
        const res = await callApi(route, t);
        const body = await res.text();
        expect(res.status).toBe(502);
        expect(body).toContain(MESSAGE);
        expect(body).not.toContain('C-002');
      }
    });

    it('auditor: itens da própria regional passam', async () => {
      const items = [factory(1, 'C-002'), factory(2, 'C-005')];
      response = () => Promise.resolve(Response.json(items));
      const res = await callApi(route, await token('AUDITOR', 'Sul'));
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual(items);
    });

    it('gestor sem regionCode: não envia filtro de regional', async () => {
      const items = [
        factory(1, 'C-002'),
        factory(2, 'C-001', { regionCode: 'Nordeste' }),
        factory(3, 'C-007', { regionCode: 'Sudeste' }),
      ];
      response = () => Promise.resolve(Response.json(items));
      const t = await token('MANAGER');
      const res = await callApi(route, t);
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual(items);
      expect(calls[0].url.search).toBe('');
      expect(calls[0].authorization).toBe(`Bearer ${t}`);
    });

    it('gestor com regionCode e contractCode: repassa os dois filtros', async () => {
      const res = await callApi(
        `${route}?regionCode=Sudeste&contractCode=C-001`,
        await token('MANAGER'),
      );
      expect(res.status).toBe(200);
      expect(calls[0].url.searchParams.get('regionCode')).toBe('Sudeste');
      expect(calls[0].url.searchParams.get('contractCode')).toBe('C-001');
    });

    it('sem token ou com token inválido recebe 401 e a API não é chamada', async () => {
      expect((await callApi(route)).status).toBe(401);
      expect((await callApi(route, 'lixo.lixo.lixo')).status).toBe(401);
      const another = new JwtService({
        secret: 'outro-segredo-com-mais-de-32-caracteres!!',
      });
      const fake = await another.signAsync(
        { sub: 'u', role: 'MANAGER' },
        { expiresIn: '1h' },
      );
      expect((await callApi(route, fake)).status).toBe(401);
      expect(calls).toHaveLength(0);
    });

    it.each([
      'contractCode=a%20b',
      'contractCode=' + 'a'.repeat(31),
      'contractCode=',
      'contractCode=C-1;drop',
      'contractCode=C-1&contractCode=C-2',
      'outro=1',
    ])('filtro inválido (%s) recebe 400', async (query) => {
      const res = await callApi(`${route}?${query}`, await token('MANAGER'));
      expect(res.status).toBe(400);
      expect(calls).toHaveLength(0);
    });

    it('regionCode com formato inválido recebe 400 para o gestor', async () => {
      const res = await callApi(
        `${route}?regionCode=Sul%20x`,
        await token('MANAGER'),
      );
      expect(res.status).toBe(400);
      expect(calls).toHaveLength(0);
    });

    describe.each([
      [
        'API com 401',
        () => Promise.resolve(new Response('{"segredo":"x"}', { status: 401 })),
      ],
      [
        'API com 403',
        () =>
          Promise.resolve(new Response('proibido-interno', { status: 403 })),
      ],
      [
        'API com 400',
        () => Promise.resolve(new Response('detalhe-interno', { status: 400 })),
      ],
      [
        'API com 500',
        () => Promise.resolve(new Response('stack-interna', { status: 500 })),
      ],
      [
        'rede fora do ar',
        () => Promise.reject(new Error('connect ECONNREFUSED a-api:3001')),
      ],
      [
        'timeout',
        () =>
          Promise.reject(new DOMException('limite interno', 'TimeoutError')),
      ],
      [
        'corpo que não é lista',
        () => Promise.resolve(Response.json({ error: 'x' })),
      ],
      [
        'corpo inválido',
        () => Promise.resolve(new Response('<html>', { status: 200 })),
      ],
    ])('%s', (_name, failure) => {
      it('vira 502 com mensagem fixa e sem vazar detalhes', async () => {
        response = failure;
        const t = await token('MANAGER');
        const res = await callApi(route, t);
        const body = await res.text();
        expect(res.status).toBe(502);
        expect(JSON.parse(body)).toMatchObject({ message: MESSAGE });
        for (const forbidden of [
          'segredo',
          'proibido-interno',
          'detalhe-interno',
          'stack-interna',
          'ECONNREFUSED',
          'limite interno',
          'a-api',
          t,
        ]) {
          expect(body).not.toContain(forbidden);
        }
      });
    });

    it('não registra o token em log', async () => {
      response = () => Promise.reject(new Error('falha'));
      const t = await token('AUDITOR', 'Sul');
      await callApi(route, t);
      await callApi(`${route}?regionCode=Sul`, t);
      expect(logs.join('\n')).not.toContain(t);
    });
  });

  it('exceção sem obsoleta booleano vira 502', async () => {
    response = () =>
      Promise.resolve(
        Response.json([exc(1, 'C-002', { obsolete: undefined })]),
      );
    const res = await callApi('/exceptions', await token('MANAGER'));
    expect(res.status).toBe(502);
  });
});
