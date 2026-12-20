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
import { ContratosModule } from './contratos.module';
import { linhaDoTempoDe } from './linha-do-tempo';

const SEGREDO = 'segredo-de-teste-com-mais-de-32-caracteres!';
const API = 'http://a-api:3001';

@Global()
@Module({
  providers: [{ provide: PrismaService, useValue: {} }],
  exports: [PrismaService],
})
class PrismaFalsoModule {}

const contexto = (cdRegional = 'Sul') => ({
  contrato: {
    cdContrato: 'C-002',
    cdCategoria: 'OBRAS',
    cdRegional,
    dtInicio: '2026-01-01',
    dtFimOriginal: '2026-06-30',
    dtFimEfetivo: '2026-12-31',
    vlTetoInicial: '100000.00',
    saldo: {
      tetoTotal: '100000.00',
      consumido: '1.00',
      disponivel: '99999.00',
    },
  },
  eventos: [
    {
      tipo: 'PRORROGACAO',
      origem: 'ESTRUTURADA',
      dtInicio: null,
      dtFim: '2026-12-31',
      valor: null,
      trechoLiteral: null,
    },
    {
      tipo: 'SUSPENSAO',
      origem: 'IA',
      dtInicio: '2026-03-10',
      dtFim: '2026-03-20',
      valor: null,
      trechoLiteral: 'Ficam suspensos',
    },
  ],
  precos: [
    {
      cdItemServico: 'I-2',
      vlUnitario: '5.00',
      dtInicioVigencia: '2026-01-01',
      dtFimVigencia: null,
      nrAditivoOrigem: null,
    },
    {
      cdItemServico: 'I-1',
      vlUnitario: '11.00',
      dtInicioVigencia: '2026-05-01',
      dtFimVigencia: null,
      nrAditivoOrigem: 1,
    },
    {
      cdItemServico: 'I-1',
      vlUnitario: '10.00',
      dtInicioVigencia: '2026-01-01',
      dtFimVigencia: '2026-04-30',
      nrAditivoOrigem: null,
    },
  ],
  clausulas: [{ tipo: 'PRECO', nrAditivo: null, texto: 'Cláusula 3ª' }],
  excecoes: [{ codigo: 'E1' }],
  truncado: [],
});

describe('linhaDoTempoDe', () => {
  it('agrupa preços por item, mantém a ordem da trilhaA e só repassa os campos da spec', () => {
    const c = contexto();
    const r = linhaDoTempoDe({
      ...c,
      eventos: c.eventos.map((e) => ({
        ...e,
        idAnexo: 'GED-1',
        status: 'APROVADO',
      })),
    });
    expect(r.eventos.map((e) => e.tipo)).toEqual(['PRORROGACAO', 'SUSPENSAO']);
    expect(Object.keys(r.eventos[0]).sort()).toEqual([
      'dtFim',
      'dtInicio',
      'origem',
      'tipo',
      'trechoLiteral',
      'valor',
    ]);
    expect(
      r.precos.map((p) => [
        p.cdItemServico,
        p.versoes.map((v) => v.vlUnitario),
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
  let resposta: () => Promise<Response>;
  const caminhos: string[] = [];
  const fetchReal = globalThis.fetch;

  beforeAll(async () => {
    Object.assign(process.env, {
      A_API_URL: API,
      JWT_SECRET: SEGREDO,
      SEED_ENABLED: 'false',
      GEMINI_MODE: 'mock',
      DATABASE_URL: 'postgresql://u:p@db:5432/d?schema=bff',
    });
    for (const nivel of ['log', 'error', 'warn', 'debug', 'verbose'] as const) {
      jest.spyOn(Logger.prototype, nivel).mockImplementation(() => undefined);
    }
    jest.spyOn(globalThis, 'fetch').mockImplementation((entrada, init) => {
      const url = new URL(
        entrada instanceof Request ? entrada.url : String(entrada),
      );
      if (url.origin !== API) return fetchReal(entrada, init);
      caminhos.push(url.pathname);
      return resposta();
    });
    const modulo = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          validate: validateEnv,
        }),
        PrismaFalsoModule,
        AuthModule,
        ContratosModule,
      ],
    }).compile();
    app = modulo.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.listen(0);
    base = await app.getUrl();
    jwt = modulo.get(JwtService);
  });

  afterAll(async () => {
    jest.restoreAllMocks();
    await app.close();
  });

  beforeEach(() => {
    caminhos.length = 0;
    resposta = () => Promise.resolve(Response.json(contexto()));
  });

  const token = (papel: 'AUDITOR' | 'GESTOR', regional?: string) =>
    jwt.signAsync({ sub: 'u1', papel, ...(regional && { regional }) });

  const pedir = (t?: string, id = 'C-002') =>
    fetchReal(`${base}/contracts/${id}/timeline`, {
      headers: t ? { authorization: `Bearer ${t}` } : {},
    });

  it('AUDITOR da regional recebe contrato, eventos e preços, sem cláusulas, exceções nem saldo', async () => {
    const r = await pedir(await token('AUDITOR', 'Sul'));
    expect(r.status).toBe(200);
    const corpo = (await r.json()) as Record<string, unknown>;
    expect(Object.keys(corpo).sort()).toEqual([
      'contrato',
      'eventos',
      'precos',
      'truncado',
    ]);
    expect(corpo.contrato).not.toHaveProperty('saldo');
    expect(caminhos).toEqual(['/contratos/C-002/contexto']);
  });

  it('GESTOR recebe 200', async () => {
    expect((await pedir(await token('GESTOR'))).status).toBe(200);
  });

  it('AUDITOR de outra regional recebe o 404 da trilhaA', async () => {
    resposta = () =>
      Promise.resolve(
        Response.json({ message: 'contrato não encontrado' }, { status: 404 }),
      );
    expect((await pedir(await token('AUDITOR', 'Norte'))).status).toBe(404);
  });

  it('trilhaA devolvendo outra regional vira 502 sem dados', async () => {
    resposta = () => Promise.resolve(Response.json(contexto('Norte')));
    const r = await pedir(await token('AUDITOR', 'Sul'));
    expect(r.status).toBe(502);
    expect(await r.text()).not.toContain('C-002');
  });

  it('código inválido dá 400 e sem token dá 401, sem chamar a trilhaA', async () => {
    expect((await pedir(await token('AUDITOR', 'Sul'), 'C%20002')).status).toBe(
      400,
    );
    expect((await pedir()).status).toBe(401);
    expect(caminhos).toEqual([]);
  });
});
