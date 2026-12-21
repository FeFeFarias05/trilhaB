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
import { AuthModule } from '../auth/auth.module';
import { validateEnv } from '../config/env.validation';
import { PrismaService } from '../prisma/prisma.service';
import { ContractsModule } from './contracts.module';
import { timelineOf } from './timeline';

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
    originalEndDate: '2026-06-30',
    effectiveEndDate: '2026-12-31',
    initialCeiling: '100000.00',
    balance: {
      totalCeiling: '100000.00',
      consumed: '1.00',
      available: '99999.00',
    },
  },
  events: [
    {
      type: 'EXTENSION',
      source: 'STRUCTURED',
      startDate: null,
      endDate: '2026-12-31',
      amount: null,
      literalExcerpt: null,
    },
    {
      type: 'SUSPENSION',
      source: 'AI',
      startDate: '2026-03-10',
      endDate: '2026-03-20',
      amount: null,
      literalExcerpt: 'Ficam suspensos',
    },
  ],
  prices: [
    {
      serviceItemCode: 'I-2',
      unitPrice: '5.00',
      termStartDate: '2026-01-01',
      termEndDate: null,
      sourceAddendumNumber: null,
    },
    {
      serviceItemCode: 'I-1',
      unitPrice: '11.00',
      termStartDate: '2026-05-01',
      termEndDate: null,
      sourceAddendumNumber: 1,
    },
    {
      serviceItemCode: 'I-1',
      unitPrice: '10.00',
      termStartDate: '2026-01-01',
      termEndDate: '2026-04-30',
      sourceAddendumNumber: null,
    },
  ],
  clauses: [{ type: 'PRICE', addendumNumber: null, text: 'Cláusula 3ª' }],
  exceptions: [{ code: 'E1' }],
  truncated: [],
});

describe('timelineOf', () => {
  it('agrupa preços por item, mantém a ordem da trilhaA e só repassa os campos da spec', () => {
    const c = context();
    const r = timelineOf({
      ...c,
      events: c.events.map((e) => ({
        ...e,
        attachmentId: 'GED-1',
        status: 'APPROVED',
      })),
    });
    expect(r.events.map((e) => e.type)).toEqual(['EXTENSION', 'SUSPENSION']);
    expect(Object.keys(r.events[0]).sort()).toEqual([
      'amount',
      'endDate',
      'literalExcerpt',
      'source',
      'startDate',
      'type',
    ]);
    expect(
      r.prices.map((p) => [
        p.serviceItemCode,
        p.versions.map((v) => v.unitPrice),
      ]),
    ).toEqual([
      ['I-2', ['5.00']],
      ['I-1', ['11.00', '10.00']],
    ]);
  });
});

describe('GET /contracts/:id/timeline', () => {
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
        ContractsModule,
      ],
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
    paths.length = 0;
    response = () => Promise.resolve(Response.json(context()));
  });

  const token = (role: 'AUDITOR' | 'MANAGER', region?: string) =>
    jwt.signAsync({ sub: 'u1', role, ...(region && { region }) });

  const ask = (t?: string, id = 'C-002') =>
    fetchReal(`${base}/contracts/${id}/timeline`, {
      headers: t ? { authorization: `Bearer ${t}` } : {},
    });

  it('AUDITOR da regional recebe contrato, eventos e preços, sem cláusulas, exceções nem saldo', async () => {
    const r = await ask(await token('AUDITOR', 'Sul'));
    expect(r.status).toBe(200);
    const body = (await r.json()) as Record<string, unknown>;
    expect(Object.keys(body).sort()).toEqual([
      'contract',
      'events',
      'prices',
      'truncated',
    ]);
    expect(body.contract).not.toHaveProperty('balance');
    expect(paths).toEqual(['/contracts/C-002/context']);
  });

  it('GESTOR recebe 200', async () => {
    expect((await ask(await token('MANAGER'))).status).toBe(200);
  });

  it('AUDITOR de outra regional recebe o 404 da trilhaA', async () => {
    response = () =>
      Promise.resolve(
        Response.json({ message: 'contrato não encontrado' }, { status: 404 }),
      );
    expect((await ask(await token('AUDITOR', 'Norte'))).status).toBe(404);
  });

  it('trilhaA devolvendo outra regional vira 502 sem dados', async () => {
    response = () => Promise.resolve(Response.json(context('Norte')));
    const r = await ask(await token('AUDITOR', 'Sul'));
    expect(r.status).toBe(502);
    expect(await r.text()).not.toContain('C-002');
  });

  it('código inválido dá 400 e sem token dá 401, sem chamar a trilhaA', async () => {
    expect((await ask(await token('AUDITOR', 'Sul'), 'C%20002')).status).toBe(
      400,
    );
    expect((await ask()).status).toBe(401);
    expect(paths).toEqual([]);
  });
});
