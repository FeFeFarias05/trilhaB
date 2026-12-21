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
import { ExtractionController } from '../extraction/extraction.controller';
import { SuggestionsController } from './suggestions.controller';

const SECRET = 'segredo-de-teste-com-mais-de-32-caracteres!';
const API = 'http://a-api:3001';

@Global()
@Module({
  providers: [
    {
      provide: PrismaService,
      useValue: {
        user: {
          findMany: () =>
            Promise.resolve([{ id: 'u1', email: 'auditor.sul@trilha.test' }]),
        },
      },
    },
  ],
  exports: [PrismaService],
})
class FakePrismaModule {}

const suggestion = (regionCode = 'Sul', decidedBy: string | null = null) => ({
  id: 3,
  contractCode: 'C-001',
  regionCode,
  type: 'SUSPENSION',
  startDate: '2026-03-10',
  endDate: '2026-03-20',
  amount: null,
  literalExcerpt: 'Ficam suspensos os serviços de 10/03/2026 a 20/03/2026.',
  fileName: 'termo.pdf',
  extractionSource: 'mock: leitor de padrões',
  status: decidedBy ? 'APPROVED' : 'SUGGESTED',
  decidedBy,
  decidedAt: decidedBy ? '2026-12-20T10:00:00.000Z' : null,
  rejectionReason: null,
  decisionComment: null,
});

describe('sugestões da IA no BFF', () => {
  let app: INestApplication;
  let base: string;
  let jwt: JwtService;
  const calls: { url: URL; method: string; body: unknown }[] = [];
  let response: () => Response;
  const fetchReal = globalThis.fetch;

  beforeAll(async () => {
    Object.assign(process.env, {
      A_API_URL: API,
      JWT_SECRET: SECRET,
      SEED_ENABLED: 'false',
      DATABASE_URL: 'postgresql://u:p@db:5432/d?schema=bff',
    });
    for (const level of ['log', 'error', 'warn'] as const) {
      jest.spyOn(Logger.prototype, level).mockImplementation(() => undefined);
    }
    jest.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      if (url.origin !== API) return fetchReal(input, init);
      calls.push({
        url,
        method: init?.method ?? 'GET',
        body:
          typeof init?.body === 'string'
            ? (JSON.parse(init.body) as unknown)
            : undefined,
      });
      return Promise.resolve(response());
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
      controllers: [SuggestionsController, ExtractionController],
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
    response = () => Response.json([suggestion()]);
  });

  const token = (role: 'AUDITOR' | 'MANAGER', region?: string) =>
    jwt.signAsync({ sub: 'u1', role, ...(region && { region }) });

  const callApi = (path: string, t?: string, body?: unknown) =>
    fetchReal(`${base}${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: {
        'content-type': 'application/json',
        ...(t && { authorization: `Bearer ${t}` }),
      },
      ...(body !== undefined && { body: JSON.stringify(body) }),
    });

  it('lista pendentes por padrão e decididas com o e-mail de quem decidiu', async () => {
    const auditor = await token('AUDITOR', 'Sul');
    expect((await callApi('/suggestions', auditor)).status).toBe(200);
    expect(calls[0].url.search).toBe('?state=PENDING');
    response = () => Response.json([suggestion('Sul', 'u1')]);
    const stateFilter = await callApi('/suggestions?state=DECIDED', auditor);
    expect(calls[1].url.search).toBe('?state=DECIDED');
    expect(await stateFilter.json()).toEqual([
      suggestion('Sul', 'auditor.sul@trilha.test'),
    ]);
    expect((await callApi('/suggestions?state=TODAS', auditor)).status).toBe(
      400,
    );
  });

  it('item de outra regional para o auditor vira 502; sem token, 401', async () => {
    response = () => Response.json([suggestion('Nordeste')]);
    expect(
      (await callApi('/suggestions', await token('AUDITOR', 'Sul'))).status,
    ).toBe(502);
    expect((await callApi('/suggestions', await token('MANAGER'))).status).toBe(
      200,
    );
    expect((await callApi('/suggestions')).status).toBe(401);
  });

  it('decidir e reabrir: auditor repassa, gestor 403, 409 e 400 repassados', async () => {
    const auditor = await token('AUDITOR', 'Sul');
    response = () => Response.json(suggestion());
    const request = { action: 'REOPEN', comment: 'aprovei o termo errado' };
    expect(
      (await callApi('/suggestions/3/decision', auditor, request)).status,
    ).toBe(201);
    expect(calls[0]).toMatchObject({ method: 'POST', body: request });
    expect(calls[0].url.pathname).toBe('/suggestions/3/decision');
    expect(
      (
        await callApi(
          '/suggestions/3/decision',
          await token('MANAGER'),
          request,
        )
      ).status,
    ).toBe(403);
    expect(
      (await callApi('/suggestions/3/decision', auditor, { action: 'DELETE' }))
        .status,
    ).toBe(400);
    calls.length = 0;
    for (const invalid of [
      { action: 'REJECT' },
      { action: 'APPROVE', reason: 'OTHER' },
      { action: 'REOPEN', comment: 'curta' },
    ]) {
      expect(
        (await callApi('/suggestions/3/decision', auditor, invalid)).status,
      ).toBe(400);
    }
    expect(calls).toHaveLength(0);
    response = () =>
      Response.json({ message: 'a sugestão já foi decidida' }, { status: 409 });
    const conflict = await callApi('/suggestions/3/decision', auditor, {
      action: 'APPROVE',
    });
    expect(conflict.status).toBe(409);
  });

  it('histórico troca o id de quem decidiu pelo e-mail', async () => {
    const history = (regionCode: string) => ({
      id: 3,
      regionCode,
      status: 'SUGGESTED',
      decisions: [
        {
          action: 'APPROVE',
          reason: null,
          comment: null,
          decider: 'u1',
          decidedAt: '2026-12-20T10:00:00.000Z',
        },
        {
          action: 'REOPEN',
          reason: null,
          comment: 'aprovei o termo errado',
          decider: 'removido',
          decidedAt: '2026-12-20T11:00:00.000Z',
        },
        {
          action: 'MARK_OBSOLETE',
          reason: null,
          comment: 'o texto do documento mudou',
          decider: 'sistema',
          decidedAt: '2026-12-21T09:00:00.000Z',
        },
      ],
    });
    response = () => Response.json(history('Sul'));
    const r = await callApi('/suggestions/3/decisions', await token('MANAGER'));
    const body = (await r.json()) as {
      regionCode: string;
      decisions: { decider: string | null }[];
    };
    expect(body.regionCode).toBe('Sul');
    expect(body.decisions.map((d) => d.decider)).toEqual([
      'auditor.sul@trilha.test',
      null,
      'sistema',
    ]);
    expect(
      (await callApi('/suggestions/3/decisions', await token('AUDITOR', 'Sul')))
        .status,
    ).toBe(200);
    response = () => Response.json(history('Nordeste'));
    expect(
      (await callApi('/suggestions/3/decisions', await token('AUDITOR', 'Sul')))
        .status,
    ).toBe(502);
  });

  it('falhas e tentar de novo', async () => {
    response = () =>
      Response.json([
        {
          attachmentId: 'GED-1',
          contractCode: 'C-001',
          regionCode: 'Sul',
          fileName: 'termo.pdf',
          attempts: 3,
          error: 'HTTP_503',
        },
      ]);
    const auditor = await token('AUDITOR', 'Sul');
    expect((await callApi('/extraction/failures', auditor)).status).toBe(200);
    response = () =>
      Response.json({ attachmentId: 'GED-1', status: 'PENDING' });
    expect(
      (await callApi('/extraction/documents/GED-1/retry', auditor, {})).status,
    ).toBe(200);
    expect(calls[1].url.pathname).toBe('/extraction/documents/GED-1/retry');
    expect(
      (await callApi('/extraction/documents/a%20b/retry', auditor, {})).status,
    ).toBe(400);
    expect(
      (
        await callApi(
          '/extraction/documents/GED-1/retry',
          await token('MANAGER'),
          {},
        )
      ).status,
    ).toBe(403);
  });
});
