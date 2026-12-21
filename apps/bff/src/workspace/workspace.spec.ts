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
import { DRAFT_NOTICE } from './draft';
import { AiUnavailable } from '../ai/ai-flow';
import { DraftService } from './draft.service';
import { WorkspaceController } from './workspace.controller';

const SECRET = 'segredo-de-teste-com-mais-de-32-caracteres!';
const API = 'http://a-api:3001';

@Global()
@Module({
  providers: [{ provide: PrismaService, useValue: {} }],
  exports: [PrismaService],
})
class FakePrismaModule {}

const workspace = (regionCode = 'Sul') => ({
  exception: {
    id: 7,
    contractCode: 'C-002',
    regionCode,
    movementId: 70,
    code: 'E1',
    severity: 'MEDIUM',
    direction: 'ABOVE',
    chargedAmount: '1100.00',
    dueAmount: '1000.00',
    difference: '100.00',
    status: 'OPEN',
    obsolete: false,
    calculationMemo: { steps: ['passo'] },
  },
  serviceDate: '2026-04-10',
  timeline: {
    startDate: '2026-01-01',
    originalEndDate: '2026-12-31',
    events: [{ id: 1, type: 'SUSPENSION' }],
    prices: [],
  },
  clause: { type: 'PRICE', text: 'Cláusula 3ª', fileName: 'c.pdf' },
  noClauseReason: null,
});

describe('workspace e minuta no BFF', () => {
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
      controllers: [WorkspaceController],
      providers: [DraftService],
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
    response = () => Promise.resolve(Response.json(workspace()));
  });

  const token = (role: 'AUDITOR' | 'MANAGER', region?: string) =>
    jwt.signAsync({ sub: 'u1', role, ...(region && { region }) });

  const fetchList = (path: string, t?: string) =>
    fetchReal(`${base}${path}`, {
      headers: t ? { authorization: `Bearer ${t}` } : {},
    });

  it('workspace: auditor recebe o que a trilhaA devolveu', async () => {
    const res = await fetchList(
      '/exceptions/7/workspace',
      await token('AUDITOR', 'Sul'),
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(workspace());
    expect(paths).toEqual(['/exceptions/7/workspace']);
  });

  it('workspace de outra regional vira 502 para auditor e passa para gestor', async () => {
    response = () => Promise.resolve(Response.json(workspace('Nordeste')));
    expect(
      (
        await fetchList(
          '/exceptions/7/workspace',
          await token('AUDITOR', 'Sul'),
        )
      ).status,
    ).toBe(502);
    expect(
      (await fetchList('/exceptions/7/workspace', await token('MANAGER')))
        .status,
    ).toBe(200);
  });

  it.each([
    ['sem exceção', { ...workspace(), exception: null }],
    ['cláusula sem texto', { ...workspace(), clause: { type: 'PRICE' } }],
    ['competência numérica', { ...workspace(), serviceDate: 5 }],
    [
      'linha do tempo sem eventos',
      { ...workspace(), timeline: { startDate: '2026-01-01' } },
    ],
  ])('workspace inválido (%s) vira 502', async (_name, body) => {
    response = () => Promise.resolve(Response.json(body));
    expect(
      (await fetchList('/exceptions/7/workspace', await token('MANAGER')))
        .status,
    ).toBe(502);
  });

  it('não repassa o trecho literal dos eventos ao navegador', async () => {
    const withExcerpt = workspace();
    withExcerpt.timeline.events = [
      { id: 1, type: 'SUSPENSION', literalExcerpt: 'texto do GED' } as never,
    ];
    response = () => Promise.resolve(Response.json(withExcerpt));
    const body = (await (
      await fetchList('/exceptions/7/workspace', await token('MANAGER'))
    ).json()) as typeof withExcerpt;
    expect(body.timeline.events).toEqual([{ id: 1, type: 'SUSPENSION' }]);
  });

  it('404 da trilhaA é repassado', async () => {
    response = () =>
      Promise.resolve(
        Response.json(
          { statusCode: 404, message: 'exceção não encontrada' },
          { status: 404 },
        ),
      );
    expect(
      (
        await fetchList(
          '/exceptions/7/workspace',
          await token('AUDITOR', 'Sul'),
        )
      ).status,
    ).toBe(404);
    expect(
      (await fetchList('/exceptions/7/draft', await token('AUDITOR', 'Sul')))
        .status,
    ).toBe(404);
  });

  it('sem token 401 e id inválido 400, sem chamar a trilhaA', async () => {
    expect((await fetchList('/exceptions/7/workspace')).status).toBe(401);
    expect((await fetchList('/exceptions/7/draft')).status).toBe(401);
    expect(
      (await fetchList('/exceptions/x/draft', await token('MANAGER'))).status,
    ).toBe(400);
    expect(paths).toEqual([]);
  });

  it('minuta de outra regional vira 502 antes de começar o texto', async () => {
    response = () => Promise.resolve(Response.json(workspace('Nordeste')));
    const res = await fetchList(
      '/exceptions/7/draft',
      await token('AUDITOR', 'Sul'),
    );
    expect(res.status).toBe(502);
    expect(await res.text()).not.toContain('RASCUNHO');
  });

  it('a 21ª minuta do mesmo usuário em um minuto recebe 429, outro usuário não', async () => {
    const t = await jwt.signAsync({ sub: 'limite', role: 'MANAGER' });
    const status: number[] = [];
    for (let i = 0; i < 21; i += 1) {
      const res = await fetchList('/exceptions/7/draft', t);
      status.push(res.status);
      await res.body?.cancel();
    }
    expect(status).toEqual([...Array<number>(20).fill(200), 429]);
    const another = await fetchList(
      '/exceptions/7/draft',
      await jwt.signAsync({ sub: 'outro', role: 'MANAGER' }),
    );
    expect(another.status).toBe(200);
    await another.body?.cancel();
  });

  it('minuta indisponível antes do primeiro pedaço responde 502 sem texto', async () => {
    jest
      .spyOn(DraftService.prototype, 'generate')
      .mockImplementationOnce(async function* () {
        yield* [];
        await Promise.reject(new AiUnavailable());
      });
    const res = await fetchList('/exceptions/7/draft', await token('MANAGER'));
    expect(res.status).toBe(502);
    expect(await res.text()).not.toContain('RASCUNHO');
  });

  it('minuta pelo mock chega em texto, em vários pedaços, com o aviso', async () => {
    const res = await fetchList('/exceptions/7/draft', await token('MANAGER'));
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/plain');
    expect(res.headers.get('cache-control')).toBe('no-store');
    const reader = res.body!.getReader();
    const decoder = new TextDecoder();
    const parts: string[] = [];
    for (let r = await reader.read(); !r.done; r = await reader.read()) {
      parts.push(decoder.decode(r.value));
    }
    expect(parts.length).toBeGreaterThan(5);
    expect(parts.join('').startsWith(DRAFT_NOTICE)).toBe(true);
    expect(parts.join('')).toContain('Equipe de Auditoria Contratual');
  }, 10000);
});
