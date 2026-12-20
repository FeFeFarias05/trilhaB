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
import { DecisoesController } from './decisoes.controller';

const buscarUsuarios = jest.fn<
  Promise<{ id: string; email: string }[]>,
  unknown[]
>();
const SEGREDO = 'segredo-de-teste-com-mais-de-32-caracteres!';
const API = 'http://a-api:3001';
const JUSTIFICATIVA = 'justificativa com tamanho suficiente';

@Global()
@Module({
  providers: [
    {
      provide: PrismaService,
      useValue: {
        usuario: { findMany: (...args: unknown[]) => buscarUsuarios(...args) },
      },
    },
  ],
  exports: [PrismaService],
})
class PrismaFalsoModule {}

const decisaoPublica = {
  acao: 'REJEITAR',
  motivo: 'OUTRO',
  comentario: JUSTIFICATIVA,
  dtDecisao: '2026-12-20T10:00:00.000Z',
};
const decisao = { ...decisaoPublica, decisor: 'u1' };
const decisaoComEmail = {
  ...decisaoPublica,
  decisor: 'auditor.sul@trilha.test',
};
const resultado = (cdRegional = 'Sul') => ({
  id: 7,
  cdRegional,
  status: 'REJEITADA',
  decisao,
});
const historico = (cdRegional = 'Sul') => ({
  id: 7,
  cdRegional,
  status: 'REJEITADA',
  decisoes: [decisao],
});
const valido = {
  acao: 'REJEITAR',
  statusEsperado: 'ABERTA',
  motivo: 'OUTRO',
  comentario: JUSTIFICATIVA,
};

interface Chamada {
  url: URL;
  method: string;
  authorization: string | null;
  body: unknown;
}

describe('decisões no BFF', () => {
  let app: INestApplication;
  let base: string;
  let jwt: JwtService;
  const chamadas: Chamada[] = [];
  let resposta: () => Promise<Response>;
  const fetchReal = globalThis.fetch;

  beforeAll(async () => {
    Object.assign(process.env, {
      A_API_URL: API,
      JWT_SECRET: SEGREDO,
      SEED_ENABLED: 'false',
      DATABASE_URL: 'postgresql://u:p@db:5432/d?schema=bff',
    });
    for (const nivel of ['log', 'error', 'warn', 'debug', 'verbose'] as const) {
      jest.spyOn(Logger.prototype, nivel).mockImplementation(() => undefined);
    }
    jest.spyOn(Logger, 'error').mockImplementation(() => undefined);
    jest.spyOn(globalThis, 'fetch').mockImplementation((entrada, init) => {
      const url = new URL(
        entrada instanceof Request ? entrada.url : String(entrada),
      );
      if (url.origin !== API) {
        return fetchReal(entrada, init);
      }
      chamadas.push({
        url,
        method: init?.method ?? 'GET',
        authorization: new Headers(init?.headers).get('authorization'),
        body:
          typeof init?.body === 'string'
            ? (JSON.parse(init.body) as unknown)
            : undefined,
      });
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
        AClientModule,
      ],
      controllers: [DecisoesController],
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
    buscarUsuarios.mockReset();
    buscarUsuarios.mockResolvedValue([
      { id: 'u1', email: 'auditor.sul@trilha.test' },
    ]);
    chamadas.length = 0;
    resposta = () =>
      Promise.resolve(Response.json(resultado(), { status: 201 }));
  });

  const token = (papel: 'AUDITOR' | 'GESTOR', regional?: string) =>
    jwt.signAsync({ sub: 'u1', papel, ...(regional && { regional }) });

  const postar = async (caminho: string, corpo: unknown, t?: string) =>
    fetchReal(`${base}${caminho}`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(t && { authorization: `Bearer ${t}` }),
      },
      body: JSON.stringify(corpo),
    });

  const obter = (caminho: string, t?: string) =>
    fetchReal(`${base}${caminho}`, {
      headers: t ? { authorization: `Bearer ${t}` } : {},
    });

  it('auditor decide: repassa corpo e token e devolve o resultado', async () => {
    const t = await token('AUDITOR', 'Sul');
    const res = await postar('/exceptions/7/decisions', valido, t);
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({
      ...resultado(),
      decisao: decisaoComEmail,
    });
    expect(chamadas).toHaveLength(1);
    expect(chamadas[0]).toMatchObject({
      method: 'POST',
      authorization: `Bearer ${t}`,
      body: valido,
    });
    expect(chamadas[0].url.pathname).toBe('/excecoes/7/decisoes');
  });

  it('gestor recebe 403 e a API não é chamada', async () => {
    const res = await postar(
      '/exceptions/7/decisions',
      valido,
      await token('GESTOR'),
    );
    expect(res.status).toBe(403);
    expect(chamadas).toHaveLength(0);
  });

  it('sem token responde 401', async () => {
    expect((await postar('/exceptions/7/decisions', valido)).status).toBe(401);
    expect((await obter('/exceptions/7/decisions')).status).toBe(401);
    expect(chamadas).toHaveLength(0);
  });

  it.each([
    ['id não numérico', '/exceptions/abc/decisions', valido],
    [
      'ação desconhecida',
      '/exceptions/7/decisions',
      { ...valido, acao: 'APAGAR' },
    ],
    [
      'motivo fora da lista',
      '/exceptions/7/decisions',
      { ...valido, motivo: 'X' },
    ],
    [
      'campo desconhecido',
      '/exceptions/7/decisions',
      { ...valido, decisor: 'outro' },
    ],
    [
      'rejeitar sem motivo',
      '/exceptions/7/decisions',
      { ...valido, motivo: undefined },
    ],
    [
      'rejeitar com comentário curto',
      '/exceptions/7/decisions',
      { ...valido, comentario: 'curto' },
    ],
    [
      'aprovar com motivo',
      '/exceptions/7/decisions',
      { acao: 'APROVAR', statusEsperado: 'ABERTA', motivo: 'OUTRO' },
    ],
    [
      'reabrir sem comentário',
      '/exceptions/7/decisions',
      { acao: 'REABRIR', statusEsperado: 'APROVADA' },
    ],
    [
      'comentário longo',
      '/exceptions/7/decisions',
      { ...valido, comentario: 'x'.repeat(501) },
    ],
  ])('%s responde 400 sem chamar a API', async (_nome, caminho, corpo) => {
    const res = await postar(caminho, corpo, await token('AUDITOR', 'Sul'));
    expect(res.status).toBe(400);
    expect(chamadas).toHaveLength(0);
  });

  it.each([400, 404, 409])(
    'repassa %i da API com a mesma mensagem',
    async (status) => {
      resposta = () =>
        Promise.resolve(
          Response.json(
            { statusCode: status, message: 'mensagem da API' },
            { status },
          ),
        );
      const res = await postar(
        '/exceptions/7/decisions',
        valido,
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
      () =>
        Promise.resolve(Response.json(resultado('Nordeste'), { status: 201 })),
    ],
  ])('%s vira 502', async (_nome, falha) => {
    resposta = falha;
    const res = await postar(
      '/exceptions/7/decisions',
      valido,
      await token('AUDITOR', 'Sul'),
    );
    expect(res.status).toBe(502);
    expect(JSON.stringify(await res.json())).not.toContain('Nordeste');
  });

  it.each([
    ['decisoes não é lista', { ...historico(), decisoes: {} }],
    [
      'item sem ação',
      {
        ...historico(),
        decisoes: [{ dtDecisao: 'x', motivo: null, comentario: null }],
      },
    ],
  ])('histórico inválido (%s) vira 502', async (_nome, corpo) => {
    resposta = () => Promise.resolve(Response.json(corpo));
    expect(
      (await obter('/exceptions/7/decisions', await token('GESTOR'))).status,
    ).toBe(502);
  });

  it('decisor sem usuário no BFF vem nulo e a busca usa só ids únicos', async () => {
    buscarUsuarios.mockResolvedValue([]);
    resposta = () =>
      Promise.resolve(
        Response.json({ ...historico(), decisoes: [decisao, decisao] }),
      );
    const res = await obter('/exceptions/7/decisions', await token('GESTOR'));
    expect(res.status).toBe(200);
    const corpo = (await res.json()) as { decisoes: { decisor: unknown }[] };
    expect(corpo.decisoes.map((d) => d.decisor)).toEqual([null, null]);
    expect(buscarUsuarios).toHaveBeenCalledWith({
      where: { id: { in: ['u1'] } },
      select: { id: true, email: true },
    });
  });

  it('decisão sem decisor da API vira 502', async () => {
    resposta = () =>
      Promise.resolve(
        Response.json(
          { ...resultado(), decisao: decisaoPublica },
          { status: 201 },
        ),
      );
    const res = await postar(
      '/exceptions/7/decisions',
      valido,
      await token('AUDITOR', 'Sul'),
    );
    expect(res.status).toBe(502);
  });

  it('histórico repassa 404 da API', async () => {
    resposta = () =>
      Promise.resolve(
        Response.json(
          { statusCode: 404, message: 'exceção não encontrada' },
          { status: 404 },
        ),
      );
    const res = await obter(
      '/exceptions/7/decisions',
      await token('AUDITOR', 'Sul'),
    );
    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({
      message: 'exceção não encontrada',
    });
  });

  it('histórico: auditor e gestor leem; regional diferente vira 502 para auditor', async () => {
    resposta = () => Promise.resolve(Response.json(historico()));
    const auditor = await obter(
      '/exceptions/7/decisions',
      await token('AUDITOR', 'Sul'),
    );
    expect(auditor.status).toBe(200);
    expect(await auditor.json()).toEqual({
      ...historico(),
      decisoes: [decisaoComEmail],
    });
    resposta = () => Promise.resolve(Response.json(historico('Nordeste')));
    expect(
      (await obter('/exceptions/7/decisions', await token('GESTOR'))).status,
    ).toBe(200);
    expect(
      (await obter('/exceptions/7/decisions', await token('AUDITOR', 'Sul')))
        .status,
    ).toBe(502);
    expect(
      chamadas.every(
        (c) => c.method === 'GET' && c.url.pathname === '/excecoes/7/decisoes',
      ),
    ).toBe(true);
  });
});
