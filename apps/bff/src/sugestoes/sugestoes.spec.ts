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
import { SugestoesController } from './sugestoes.controller';

const SEGREDO = 'segredo-de-teste-com-mais-de-32-caracteres!';
const API = 'http://a-api:3001';

@Global()
@Module({
  providers: [
    {
      provide: PrismaService,
      useValue: {
        usuario: {
          findMany: () =>
            Promise.resolve([{ id: 'u1', email: 'auditor.sul@trilha.test' }]),
        },
      },
    },
  ],
  exports: [PrismaService],
})
class PrismaFalsoModule {}

const sugestao = (cdRegional = 'Sul', decididoPor: string | null = null) => ({
  id: 3,
  cdContrato: 'C-001',
  cdRegional,
  tipo: 'SUSPENSAO',
  dtInicio: '2026-03-10',
  dtFim: '2026-03-20',
  valor: null,
  trechoLiteral: 'Ficam suspensos os serviços de 10/03/2026 a 20/03/2026.',
  nmArquivo: 'termo.pdf',
  origemExtracao: 'mock: leitor de padrões',
  status: decididoPor ? 'APROVADO' : 'SUGERIDO',
  decididoPor,
  dtDecisao: decididoPor ? '2026-12-20T10:00:00.000Z' : null,
  motivoRejeicao: null,
  comentarioDecisao: null,
});

describe('sugestões da IA no BFF', () => {
  let app: INestApplication;
  let base: string;
  let jwt: JwtService;
  const chamadas: { url: URL; method: string; body: unknown }[] = [];
  let resposta: () => Response;
  const fetchReal = globalThis.fetch;

  beforeAll(async () => {
    Object.assign(process.env, {
      A_API_URL: API,
      JWT_SECRET: SEGREDO,
      SEED_ENABLED: 'false',
      DATABASE_URL: 'postgresql://u:p@db:5432/d?schema=bff',
    });
    for (const nivel of ['log', 'error', 'warn'] as const) {
      jest.spyOn(Logger.prototype, nivel).mockImplementation(() => undefined);
    }
    jest.spyOn(globalThis, 'fetch').mockImplementation((entrada, init) => {
      const url = new URL(
        entrada instanceof Request ? entrada.url : String(entrada),
      );
      if (url.origin !== API) return fetchReal(entrada, init);
      chamadas.push({
        url,
        method: init?.method ?? 'GET',
        body:
          typeof init?.body === 'string'
            ? (JSON.parse(init.body) as unknown)
            : undefined,
      });
      return Promise.resolve(resposta());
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
        AClientModule,
      ],
      controllers: [SugestoesController],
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
    chamadas.length = 0;
    resposta = () => Response.json([sugestao()]);
  });

  const token = (papel: 'AUDITOR' | 'GESTOR', regional?: string) =>
    jwt.signAsync({ sub: 'u1', papel, ...(regional && { regional }) });

  const chamar = (caminho: string, t?: string, corpo?: unknown) =>
    fetchReal(`${base}${caminho}`, {
      method: corpo === undefined ? 'GET' : 'POST',
      headers: {
        'content-type': 'application/json',
        ...(t && { authorization: `Bearer ${t}` }),
      },
      ...(corpo !== undefined && { body: JSON.stringify(corpo) }),
    });

  it('lista pendentes por padrão e decididas com o e-mail de quem decidiu', async () => {
    const auditor = await token('AUDITOR', 'Sul');
    expect((await chamar('/suggestions', auditor)).status).toBe(200);
    expect(chamadas[0].url.search).toBe('?situacao=PENDENTE');
    resposta = () => Response.json([sugestao('Sul', 'u1')]);
    const decididas = await chamar('/suggestions?situacao=DECIDIDA', auditor);
    expect(chamadas[1].url.search).toBe('?situacao=DECIDIDA');
    expect(await decididas.json()).toEqual([
      sugestao('Sul', 'auditor.sul@trilha.test'),
    ]);
    expect((await chamar('/suggestions?situacao=TODAS', auditor)).status).toBe(
      400,
    );
  });

  it('item de outra regional para o auditor vira 502; sem token, 401', async () => {
    resposta = () => Response.json([sugestao('Nordeste')]);
    expect(
      (await chamar('/suggestions', await token('AUDITOR', 'Sul'))).status,
    ).toBe(502);
    expect((await chamar('/suggestions', await token('GESTOR'))).status).toBe(
      200,
    );
    expect((await chamar('/suggestions')).status).toBe(401);
  });

  it('decidir e reabrir: auditor repassa, gestor 403, 409 e 400 repassados', async () => {
    const auditor = await token('AUDITOR', 'Sul');
    resposta = () => Response.json(sugestao());
    const pedido = { acao: 'REABRIR', comentario: 'aprovei o termo errado' };
    expect(
      (await chamar('/suggestions/3/decision', auditor, pedido)).status,
    ).toBe(201);
    expect(chamadas[0]).toMatchObject({ method: 'POST', body: pedido });
    expect(chamadas[0].url.pathname).toBe('/sugestoes/3/decisao');
    expect(
      (await chamar('/suggestions/3/decision', await token('GESTOR'), pedido))
        .status,
    ).toBe(403);
    expect(
      (await chamar('/suggestions/3/decision', auditor, { acao: 'APAGAR' }))
        .status,
    ).toBe(400);
    chamadas.length = 0;
    for (const invalido of [
      { acao: 'REJEITAR' },
      { acao: 'APROVAR', motivo: 'OUTRO' },
      { acao: 'REABRIR', comentario: 'curta' },
    ]) {
      expect(
        (await chamar('/suggestions/3/decision', auditor, invalido)).status,
      ).toBe(400);
    }
    expect(chamadas).toHaveLength(0);
    resposta = () =>
      Response.json({ message: 'a sugestão já foi decidida' }, { status: 409 });
    const conflito = await chamar('/suggestions/3/decision', auditor, {
      acao: 'APROVAR',
    });
    expect(conflito.status).toBe(409);
  });

  it('histórico troca o id de quem decidiu pelo e-mail', async () => {
    const historico = (cdRegional: string) => ({
      id: 3,
      cdRegional,
      status: 'SUGERIDO',
      decisoes: [
        {
          acao: 'APROVAR',
          motivo: null,
          comentario: null,
          decisor: 'u1',
          dtDecisao: '2026-12-20T10:00:00.000Z',
        },
        {
          acao: 'REABRIR',
          motivo: null,
          comentario: 'aprovei o termo errado',
          decisor: 'removido',
          dtDecisao: '2026-12-20T11:00:00.000Z',
        },
        {
          acao: 'OBSOLETAR',
          motivo: null,
          comentario: 'o texto do documento mudou',
          decisor: 'sistema',
          dtDecisao: '2026-12-21T09:00:00.000Z',
        },
      ],
    });
    resposta = () => Response.json(historico('Sul'));
    const r = await chamar('/suggestions/3/decisions', await token('GESTOR'));
    const corpo = (await r.json()) as {
      cdRegional: string;
      decisoes: { decisor: string | null }[];
    };
    expect(corpo.cdRegional).toBe('Sul');
    expect(corpo.decisoes.map((d) => d.decisor)).toEqual([
      'auditor.sul@trilha.test',
      null,
      'sistema',
    ]);
    expect(
      (await chamar('/suggestions/3/decisions', await token('AUDITOR', 'Sul')))
        .status,
    ).toBe(200);
    resposta = () => Response.json(historico('Nordeste'));
    expect(
      (await chamar('/suggestions/3/decisions', await token('AUDITOR', 'Sul')))
        .status,
    ).toBe(502);
  });

  it('falhas e tentar de novo', async () => {
    resposta = () =>
      Response.json([
        {
          idAnexo: 'GED-1',
          cdContrato: 'C-001',
          cdRegional: 'Sul',
          nmArquivo: 'termo.pdf',
          tentativas: 3,
          erro: 'HTTP_503',
        },
      ]);
    const auditor = await token('AUDITOR', 'Sul');
    expect((await chamar('/extraction/failures', auditor)).status).toBe(200);
    resposta = () => Response.json({ idAnexo: 'GED-1', status: 'PENDENTE' });
    expect(
      (await chamar('/extraction/documents/GED-1/retry', auditor, {})).status,
    ).toBe(200);
    expect(chamadas[1].url.pathname).toBe(
      '/extracao/documentos/GED-1/tentar-de-novo',
    );
    expect(
      (await chamar('/extraction/documents/a%20b/retry', auditor, {})).status,
    ).toBe(400);
    expect(
      (
        await chamar(
          '/extraction/documents/GED-1/retry',
          await token('GESTOR'),
          {},
        )
      ).status,
    ).toBe(403);
  });
});
