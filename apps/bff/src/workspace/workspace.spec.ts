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
import { AVISO_RASCUNHO } from './minuta';
import { IaIndisponivel } from '../ia/fluxo-da-ia';
import { MinutaService } from './minuta.service';
import { WorkspaceController } from './workspace.controller';

const SEGREDO = 'segredo-de-teste-com-mais-de-32-caracteres!';
const API = 'http://a-api:3001';

@Global()
@Module({
  providers: [{ provide: PrismaService, useValue: {} }],
  exports: [PrismaService],
})
class PrismaFalsoModule {}

const workspace = (cdRegional = 'Sul') => ({
  excecao: {
    id: 7,
    cdContrato: 'C-002',
    cdRegional,
    idMovimento: 70,
    codigo: 'E1',
    gravidade: 'MEDIA',
    sentido: 'A_MAIOR',
    valorCobrado: '1100.00',
    valorDevido: '1000.00',
    diferenca: '100.00',
    status: 'ABERTA',
    obsoleta: false,
    memoriaCalculo: { passos: ['passo'] },
  },
  competencia: '2026-04-10',
  linhaDoTempo: {
    dtInicio: '2026-01-01',
    dtFimOriginal: '2026-12-31',
    eventos: [{ id: 1, tipo: 'SUSPENSAO' }],
    precos: [],
  },
  clausula: { tipo: 'PRECO', texto: 'Cláusula 3ª', nmArquivo: 'c.pdf' },
  semClausula: null,
});

describe('workspace e minuta no BFF', () => {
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
    jest.spyOn(Logger, 'error').mockImplementation(() => undefined);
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
        AClientModule,
      ],
      controllers: [WorkspaceController],
      providers: [MinutaService],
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
    resposta = () => Promise.resolve(Response.json(workspace()));
  });

  const token = (papel: 'AUDITOR' | 'GESTOR', regional?: string) =>
    jwt.signAsync({ sub: 'u1', papel, ...(regional && { regional }) });

  const obter = (caminho: string, t?: string) =>
    fetchReal(`${base}${caminho}`, {
      headers: t ? { authorization: `Bearer ${t}` } : {},
    });

  it('workspace: auditor recebe o que a trilhaA devolveu', async () => {
    const res = await obter(
      '/exceptions/7/workspace',
      await token('AUDITOR', 'Sul'),
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(workspace());
    expect(caminhos).toEqual(['/excecoes/7/workspace']);
  });

  it('workspace de outra regional vira 502 para auditor e passa para gestor', async () => {
    resposta = () => Promise.resolve(Response.json(workspace('Nordeste')));
    expect(
      (await obter('/exceptions/7/workspace', await token('AUDITOR', 'Sul')))
        .status,
    ).toBe(502);
    expect(
      (await obter('/exceptions/7/workspace', await token('GESTOR'))).status,
    ).toBe(200);
  });

  it.each([
    ['sem exceção', { ...workspace(), excecao: null }],
    ['cláusula sem texto', { ...workspace(), clausula: { tipo: 'PRECO' } }],
    ['competência numérica', { ...workspace(), competencia: 5 }],
    [
      'linha do tempo sem eventos',
      { ...workspace(), linhaDoTempo: { dtInicio: '2026-01-01' } },
    ],
  ])('workspace inválido (%s) vira 502', async (_nome, corpo) => {
    resposta = () => Promise.resolve(Response.json(corpo));
    expect(
      (await obter('/exceptions/7/workspace', await token('GESTOR'))).status,
    ).toBe(502);
  });

  it('não repassa o trecho literal dos eventos ao navegador', async () => {
    const comTrecho = workspace();
    comTrecho.linhaDoTempo.eventos = [
      { id: 1, tipo: 'SUSPENSAO', trechoLiteral: 'texto do GED' } as never,
    ];
    resposta = () => Promise.resolve(Response.json(comTrecho));
    const corpo = (await (
      await obter('/exceptions/7/workspace', await token('GESTOR'))
    ).json()) as typeof comTrecho;
    expect(corpo.linhaDoTempo.eventos).toEqual([{ id: 1, tipo: 'SUSPENSAO' }]);
  });

  it('404 da trilhaA é repassado', async () => {
    resposta = () =>
      Promise.resolve(
        Response.json(
          { statusCode: 404, message: 'exceção não encontrada' },
          { status: 404 },
        ),
      );
    expect(
      (await obter('/exceptions/7/workspace', await token('AUDITOR', 'Sul')))
        .status,
    ).toBe(404);
    expect(
      (await obter('/exceptions/7/draft', await token('AUDITOR', 'Sul')))
        .status,
    ).toBe(404);
  });

  it('sem token 401 e id inválido 400, sem chamar a trilhaA', async () => {
    expect((await obter('/exceptions/7/workspace')).status).toBe(401);
    expect((await obter('/exceptions/7/draft')).status).toBe(401);
    expect(
      (await obter('/exceptions/x/draft', await token('GESTOR'))).status,
    ).toBe(400);
    expect(caminhos).toEqual([]);
  });

  it('minuta de outra regional vira 502 antes de começar o texto', async () => {
    resposta = () => Promise.resolve(Response.json(workspace('Nordeste')));
    const res = await obter(
      '/exceptions/7/draft',
      await token('AUDITOR', 'Sul'),
    );
    expect(res.status).toBe(502);
    expect(await res.text()).not.toContain('RASCUNHO');
  });

  it('a 21ª minuta do mesmo usuário em um minuto recebe 429, outro usuário não', async () => {
    const t = await jwt.signAsync({ sub: 'limite', papel: 'GESTOR' });
    const status: number[] = [];
    for (let i = 0; i < 21; i += 1) {
      const res = await obter('/exceptions/7/draft', t);
      status.push(res.status);
      await res.body?.cancel();
    }
    expect(status).toEqual([...Array<number>(20).fill(200), 429]);
    const outro = await obter(
      '/exceptions/7/draft',
      await jwt.signAsync({ sub: 'outro', papel: 'GESTOR' }),
    );
    expect(outro.status).toBe(200);
    await outro.body?.cancel();
  });

  it('minuta indisponível antes do primeiro pedaço responde 502 sem texto', async () => {
    jest
      .spyOn(MinutaService.prototype, 'gerar')
      .mockImplementationOnce(async function* () {
        yield* [];
        await Promise.reject(new IaIndisponivel());
      });
    const res = await obter('/exceptions/7/draft', await token('GESTOR'));
    expect(res.status).toBe(502);
    expect(await res.text()).not.toContain('RASCUNHO');
  });

  it('minuta pelo mock chega em texto, em vários pedaços, com o aviso', async () => {
    const res = await obter('/exceptions/7/draft', await token('GESTOR'));
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/plain');
    expect(res.headers.get('cache-control')).toBe('no-store');
    const leitor = res.body!.getReader();
    const decodificador = new TextDecoder();
    const partes: string[] = [];
    for (let r = await leitor.read(); !r.done; r = await leitor.read()) {
      partes.push(decodificador.decode(r.value));
    }
    expect(partes.length).toBeGreaterThan(5);
    expect(partes.join('').startsWith(AVISO_RASCUNHO)).toBe(true);
    expect(partes.join('')).toContain('Equipe de Auditoria Contratual');
  }, 10000);
});
