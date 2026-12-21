import { ThrottlerStorage, ThrottlerStorageService } from '@nestjs/throttler';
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
import { AiUnavailable } from '../ai/ai-flow';
import { AssistantController } from './assistant.controller';
import { AssistantService } from './assistant.service';
import { ASSISTANT_NOTICE, ANSWER_INTERRUPTED } from './question';

const SECRET = 'segredo-de-teste-com-mais-de-32-caracteres!';
const API = 'http://a-api:3001';

@Global()
@Module({
  providers: [{ provide: PrismaService, useValue: {} }],
  exports: [PrismaService],
})
class FakePrismaModule {}

const context = (regionCode = 'Sul') => ({
  contract: {
    contractCode: 'C-002',
    categoryCode: 'OBRAS',
    regionCode,
    startDate: '2026-01-01',
    originalEndDate: '2026-12-31',
    effectiveEndDate: '2026-12-31',
    initialCeiling: '100000.00',
    balance: {
      totalCeiling: '100000.00',
      consumed: '1100.00',
      available: '98900.00',
    },
  },
  events: [],
  prices: [
    {
      serviceItemCode: 'I-1',
      unitPrice: '10.00',
      termStartDate: '2026-01-01',
      termEndDate: null,
      sourceAddendumNumber: null,
    },
  ],
  clauses: [
    { type: 'PRICE', addendumNumber: null, text: 'Cláusula 3ª: R$ 10,00' },
  ],
  exceptions: [],
  truncated: [],
});

describe('assistant /contracts/:id/ask', () => {
  let app: INestApplication;
  let base: string;
  let jwt: JwtService;
  let response: () => Promise<Response>;
  const paths: string[] = [];
  const fetchReal = globalThis.fetch;

  beforeAll(async () => {
    Object.assign(process.env, {
      A_API_URL: API,
      JWT_SECRET: SECRET,
      SEED_ENABLED: 'false',
      GEMINI_MODE: 'mock',
      DATABASE_URL: 'postgresql://u:p@db:5432/d?schema=bff',
    });
    for (const level of ['log', 'error', 'warn', 'debug', 'verbose'] as const) {
      jest.spyOn(Logger.prototype, level).mockImplementation(() => undefined);
    }
    jest.spyOn(Logger, 'error').mockImplementation(() => undefined);
    jest.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      if (url.origin !== API) return fetchReal(input, init);
      paths.push(url.pathname);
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
      controllers: [AssistantController],
      providers: [AssistantService],
    })
      .overrideProvider(ThrottlerStorage)
      .useValue(new ThrottlerStorageService())
      .compile();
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
    paths.length = 0;
    response = () => Promise.resolve(Response.json(context()));
  });

  let users = 0;
  const token = (role: 'AUDITOR' | 'MANAGER', region?: string) =>
    jwt.signAsync({
      sub: `u${++users}`,
      role,
      ...(region && { region }),
    });

  const ask = (body: unknown, t?: string, id = 'C-002') =>
    fetchReal(`${base}/contracts/${id}/ask`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(t && { authorization: `Bearer ${t}` }),
      },
      body: JSON.stringify(body),
    });

  const read = async (res: Response): Promise<string[]> => {
    const reader = res.body!.getReader();
    const decoder = new TextDecoder();
    const parts: string[] = [];
    for (let r = await reader.read(); !r.done; r = await reader.read()) {
      parts.push(decoder.decode(r.value));
    }
    return parts;
  };

  it('auditor da regional recebe a resposta por streaming, com o aviso', async () => {
    const res = await ask(
      { question: 'Qual o saldo?' },
      await token('AUDITOR', 'Sul'),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/plain');
    const parts = await read(res);
    expect(parts.length).toBeGreaterThan(5);
    expect(parts.join('').startsWith(ASSISTANT_NOTICE)).toBe(true);
    expect(parts.join('')).toContain('R$ 98.900,00');
    expect(paths).toEqual(['/contracts/C-002/context']);
  }, 10000);

  it('contrato de outra regional vira 502 para auditor e passa para gestor', async () => {
    response = () => Promise.resolve(Response.json(context('Nordeste')));
    const auditor = await ask(
      { question: 'Qual o saldo?' },
      await token('AUDITOR', 'Sul'),
    );
    expect(auditor.status).toBe(502);
    expect(await auditor.text()).not.toContain('98900');
    const manager = await ask(
      { question: 'Qual o saldo?' },
      await token('MANAGER'),
    );
    expect(manager.status).toBe(200);
    await manager.body?.cancel();
  });

  it('404 da trilhaA é repassado', async () => {
    response = () =>
      Promise.resolve(
        Response.json({ message: 'contrato não encontrado' }, { status: 404 }),
      );
    expect(
      (await ask({ question: 'Qual o saldo?' }, await token('AUDITOR', 'Sul')))
        .status,
    ).toBe(404);
  });

  it('pergunta curta, longa, campo extra, código inválido e sem token não chamam a trilhaA', async () => {
    const t = await token('MANAGER');
    expect((await ask({ question: '  ab  ' }, t)).status).toBe(400);
    expect((await ask({ question: 'a'.repeat(501) }, t)).status).toBe(400);
    expect((await ask({ question: 'Qual o saldo?', extra: 1 }, t)).status).toBe(
      400,
    );
    expect(
      (await ask({ question: 'Qual o saldo?' }, t, 'C-002;x')).status,
    ).toBe(400);
    expect((await ask({ question: 'Qual o saldo?' })).status).toBe(401);
    expect(paths).toEqual([]);
  });

  it('falha antes do primeiro pedaço responde 502 sem texto', async () => {
    jest
      .spyOn(AssistantService.prototype, 'answer')
      .mockImplementationOnce(async function* () {
        yield* [];
        await Promise.reject(new AiUnavailable());
      });
    const res = await ask(
      { question: 'Qual o saldo?' },
      await token('MANAGER'),
    );
    expect(res.status).toBe(502);
    expect(await res.json()).toMatchObject({
      message: 'assistente indisponível',
    });
  });

  it('falha no meio termina com o aviso de interrupção', async () => {
    jest
      .spyOn(AssistantService.prototype, 'answer')
      .mockImplementationOnce(async function* () {
        yield 'parte';
        await Promise.reject(new Error('caiu'));
      });
    const log = jest.spyOn(Logger.prototype, 'log');
    log.mockClear();
    const res = await ask(
      { question: 'Qual o saldo?' },
      await token('MANAGER'),
    );
    expect((await read(res)).join('')).toBe(`parte${ANSWER_INTERRUPTED}`);
    const line = log.mock.calls
      .map((c) => String(c[0]))
      .find((l) => l.includes('assistant_question'));
    expect(JSON.parse(line ?? '{}')).toMatchObject({ result: 'error' });
  });

  it('interrupção dentro do fluxo da IA também registra erro', async () => {
    jest
      .spyOn(AssistantService.prototype, 'answer')
      .mockImplementationOnce(async function* () {
        yield 'parte';
        await Promise.resolve();
        yield ANSWER_INTERRUPTED;
      });
    const log = jest.spyOn(Logger.prototype, 'log');
    log.mockClear();
    const res = await ask(
      { question: 'Qual o saldo?' },
      await token('MANAGER'),
    );
    await read(res);
    const line = log.mock.calls
      .map((c) => String(c[0]))
      .find((l) => l.includes('assistant_question'));
    expect(JSON.parse(line ?? '{}')).toMatchObject({ result: 'error' });
  });

  it('o log tem usuário, contrato, resultado e duração, sem o texto da pergunta', async () => {
    const log = jest.spyOn(Logger.prototype, 'log');
    log.mockClear();
    const res = await ask(
      { question: 'Pergunta secreta do auditor' },
      await token('MANAGER'),
    );
    await read(res);
    const rows = log.mock.calls
      .map((c) => String(c[0]))
      .filter((l) => l.includes('assistant_question'));
    expect(rows).toHaveLength(1);
    expect(JSON.parse(rows[0])).toMatchObject({
      user: expect.stringMatching(/^u\d+$/) as unknown,
      contract: 'C-002',
      result: 'ok',
    });
    expect(rows[0]).not.toContain('secreta');
  }, 10000);

  it('parar antes do primeiro pedaço registra cancelada', async () => {
    jest
      .spyOn(AssistantService.prototype, 'answer')
      .mockImplementationOnce(async function* (
        _c: unknown,
        _p: string,
        signal: AbortSignal,
      ) {
        await new Promise((resolver) =>
          signal.addEventListener('abort', resolver),
        );
        yield* [];
        throw new AiUnavailable();
      });
    const log = jest.spyOn(Logger.prototype, 'log');
    log.mockClear();
    const controller = new AbortController();
    const request = fetchReal(`${base}/contracts/C-002/ask`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${await token('MANAGER')}`,
      },
      body: JSON.stringify({ question: 'Qual o saldo?' }),
      signal: controller.signal,
    }).catch(() => null);
    await new Promise((resolver) => setTimeout(resolver, 100));
    controller.abort();
    await request;
    await new Promise((resolver) => setTimeout(resolver, 100));
    const line = log.mock.calls
      .map((c) => String(c[0]))
      .find((l) => l.includes('assistant_question'));
    expect(JSON.parse(line ?? '{}')).toMatchObject({ result: 'cancelled' });
  });

  it('a 21ª pergunta do mesmo usuário em um minuto recebe 429', async () => {
    const t = await jwt.signAsync({ sub: 'limite', role: 'MANAGER' });
    const status: number[] = [];
    for (let i = 0; i < 21; i++) {
      const res = await ask({ question: 'Qual o saldo?' }, t);
      status.push(res.status);
      await res.body?.cancel();
    }
    expect(status).toEqual([...Array<number>(20).fill(200), 429]);
  });
});
