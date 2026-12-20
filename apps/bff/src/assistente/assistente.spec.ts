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
import { IaIndisponivel } from '../ia/fluxo-da-ia';
import { AssistenteController } from './assistente.controller';
import { AssistenteService } from './assistente.service';
import { AVISO_ASSISTENTE, RESPOSTA_INTERROMPIDA } from './pergunta';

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
    dtFimOriginal: '2026-12-31',
    dtFimEfetivo: '2026-12-31',
    vlTetoInicial: '100000.00',
    saldo: {
      tetoTotal: '100000.00',
      consumido: '1100.00',
      disponivel: '98900.00',
    },
  },
  eventos: [],
  precos: [
    {
      cdItemServico: 'I-1',
      vlUnitario: '10.00',
      dtInicioVigencia: '2026-01-01',
      dtFimVigencia: null,
      nrAditivoOrigem: null,
    },
  ],
  clausulas: [
    { tipo: 'PRECO', nrAditivo: null, texto: 'Cláusula 3ª: R$ 10,00' },
  ],
  excecoes: [],
  truncado: [],
});

describe('assistente /contracts/:id/ask', () => {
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
      controllers: [AssistenteController],
      providers: [AssistenteService],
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

  let usuarios = 0;
  const token = (papel: 'AUDITOR' | 'GESTOR', regional?: string) =>
    jwt.signAsync({
      sub: `u${++usuarios}`,
      papel,
      ...(regional && { regional }),
    });

  const perguntar = (corpo: unknown, t?: string, id = 'C-002') =>
    fetchReal(`${base}/contracts/${id}/ask`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(t && { authorization: `Bearer ${t}` }),
      },
      body: JSON.stringify(corpo),
    });

  const ler = async (res: Response): Promise<string[]> => {
    const leitor = res.body!.getReader();
    const decodificador = new TextDecoder();
    const partes: string[] = [];
    for (let r = await leitor.read(); !r.done; r = await leitor.read()) {
      partes.push(decodificador.decode(r.value));
    }
    return partes;
  };

  it('auditor da regional recebe a resposta por streaming, com o aviso', async () => {
    const res = await perguntar(
      { question: 'Qual o saldo?' },
      await token('AUDITOR', 'Sul'),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/plain');
    const partes = await ler(res);
    expect(partes.length).toBeGreaterThan(5);
    expect(partes.join('').startsWith(AVISO_ASSISTENTE)).toBe(true);
    expect(partes.join('')).toContain('R$ 98.900,00');
    expect(caminhos).toEqual(['/contratos/C-002/contexto']);
  }, 10000);

  it('contrato de outra regional vira 502 para auditor e passa para gestor', async () => {
    resposta = () => Promise.resolve(Response.json(contexto('Nordeste')));
    const auditor = await perguntar(
      { question: 'Qual o saldo?' },
      await token('AUDITOR', 'Sul'),
    );
    expect(auditor.status).toBe(502);
    expect(await auditor.text()).not.toContain('98900');
    const gestor = await perguntar(
      { question: 'Qual o saldo?' },
      await token('GESTOR'),
    );
    expect(gestor.status).toBe(200);
    await gestor.body?.cancel();
  });

  it('404 da trilhaA é repassado', async () => {
    resposta = () =>
      Promise.resolve(
        Response.json({ message: 'contrato não encontrado' }, { status: 404 }),
      );
    expect(
      (
        await perguntar(
          { question: 'Qual o saldo?' },
          await token('AUDITOR', 'Sul'),
        )
      ).status,
    ).toBe(404);
  });

  it('pergunta curta, longa, campo extra, código inválido e sem token não chamam a trilhaA', async () => {
    const t = await token('GESTOR');
    expect((await perguntar({ question: '  ab  ' }, t)).status).toBe(400);
    expect((await perguntar({ question: 'a'.repeat(501) }, t)).status).toBe(
      400,
    );
    expect(
      (await perguntar({ question: 'Qual o saldo?', extra: 1 }, t)).status,
    ).toBe(400);
    expect(
      (await perguntar({ question: 'Qual o saldo?' }, t, 'C-002;x')).status,
    ).toBe(400);
    expect((await perguntar({ question: 'Qual o saldo?' })).status).toBe(401);
    expect(caminhos).toEqual([]);
  });

  it('falha antes do primeiro pedaço responde 502 sem texto', async () => {
    jest
      .spyOn(AssistenteService.prototype, 'responder')
      .mockImplementationOnce(async function* () {
        yield* [];
        await Promise.reject(new IaIndisponivel());
      });
    const res = await perguntar(
      { question: 'Qual o saldo?' },
      await token('GESTOR'),
    );
    expect(res.status).toBe(502);
    expect(await res.json()).toMatchObject({
      message: 'assistente indisponível',
    });
  });

  it('falha no meio termina com o aviso de interrupção', async () => {
    jest
      .spyOn(AssistenteService.prototype, 'responder')
      .mockImplementationOnce(async function* () {
        yield 'parte';
        await Promise.reject(new Error('caiu'));
      });
    const log = jest.spyOn(Logger.prototype, 'log');
    log.mockClear();
    const res = await perguntar(
      { question: 'Qual o saldo?' },
      await token('GESTOR'),
    );
    expect((await ler(res)).join('')).toBe(`parte${RESPOSTA_INTERROMPIDA}`);
    const linha = log.mock.calls
      .map((c) => String(c[0]))
      .find((l) => l.includes('pergunta_ao_assistente'));
    expect(JSON.parse(linha ?? '{}')).toMatchObject({ resultado: 'erro' });
  });

  it('interrupção dentro do fluxo da IA também registra erro', async () => {
    jest
      .spyOn(AssistenteService.prototype, 'responder')
      .mockImplementationOnce(async function* () {
        yield 'parte';
        await Promise.resolve();
        yield RESPOSTA_INTERROMPIDA;
      });
    const log = jest.spyOn(Logger.prototype, 'log');
    log.mockClear();
    const res = await perguntar(
      { question: 'Qual o saldo?' },
      await token('GESTOR'),
    );
    await ler(res);
    const linha = log.mock.calls
      .map((c) => String(c[0]))
      .find((l) => l.includes('pergunta_ao_assistente'));
    expect(JSON.parse(linha ?? '{}')).toMatchObject({ resultado: 'erro' });
  });

  it('o log tem usuário, contrato, resultado e duração, sem o texto da pergunta', async () => {
    const log = jest.spyOn(Logger.prototype, 'log');
    log.mockClear();
    const res = await perguntar(
      { question: 'Pergunta secreta do auditor' },
      await token('GESTOR'),
    );
    await ler(res);
    const linhas = log.mock.calls
      .map((c) => String(c[0]))
      .filter((l) => l.includes('pergunta_ao_assistente'));
    expect(linhas).toHaveLength(1);
    expect(JSON.parse(linhas[0])).toMatchObject({
      usuario: expect.stringMatching(/^u\d+$/) as unknown,
      contrato: 'C-002',
      resultado: 'ok',
    });
    expect(linhas[0]).not.toContain('secreta');
  }, 10000);

  it('parar antes do primeiro pedaço registra cancelada', async () => {
    jest
      .spyOn(AssistenteService.prototype, 'responder')
      .mockImplementationOnce(async function* (
        _c: unknown,
        _p: string,
        sinal: AbortSignal,
      ) {
        await new Promise((resolver) =>
          sinal.addEventListener('abort', resolver),
        );
        yield* [];
        throw new IaIndisponivel();
      });
    const log = jest.spyOn(Logger.prototype, 'log');
    log.mockClear();
    const controle = new AbortController();
    const pedido = fetchReal(`${base}/contracts/C-002/ask`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${await token('GESTOR')}`,
      },
      body: JSON.stringify({ question: 'Qual o saldo?' }),
      signal: controle.signal,
    }).catch(() => null);
    await new Promise((resolver) => setTimeout(resolver, 100));
    controle.abort();
    await pedido;
    await new Promise((resolver) => setTimeout(resolver, 100));
    const linha = log.mock.calls
      .map((c) => String(c[0]))
      .find((l) => l.includes('pergunta_ao_assistente'));
    expect(JSON.parse(linha ?? '{}')).toMatchObject({ resultado: 'cancelada' });
  });

  it('a 21ª pergunta do mesmo usuário em um minuto recebe 429', async () => {
    const t = await jwt.signAsync({ sub: 'limite', papel: 'GESTOR' });
    const status: number[] = [];
    for (let i = 0; i < 21; i++) {
      const res = await perguntar({ question: 'Qual o saldo?' }, t);
      status.push(res.status);
      await res.body?.cancel();
    }
    expect(status).toEqual([...Array<number>(20).fill(200), 429]);
  });
});
