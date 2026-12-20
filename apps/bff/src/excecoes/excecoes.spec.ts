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
import { ExcecoesController } from './excecoes.controller';

const SEGREDO = 'segredo-de-teste-com-mais-de-32-caracteres!';
const API = 'http://a-api:3001';
const MENSAGEM = 'serviço de auditoria indisponível';

@Global()
@Module({
  providers: [{ provide: PrismaService, useValue: {} }],
  exports: [PrismaService],
})
class PrismaFalsoModule {}

const exc = (id: number, cdContrato: string, extra: object = {}) => ({
  id,
  cdContrato,
  cdRegional: 'Sul',
  idMovimento: id * 10,
  codigo: 'E1',
  gravidade: 'ALTA',
  sentido: null,
  valorCobrado: '10.00',
  valorDevido: null,
  diferenca: null,
  status: 'ABERTA',
  obsoleta: false,
  memoriaCalculo: { regra: 'x' },
  ...extra,
});

const pend = (id: number, cdContrato: string, extra: object = {}) => ({
  id,
  cdContrato,
  cdRegional: 'Sul',
  idMovimento: id * 10,
  nrDocMiro: '5100',
  linha: 1,
  idBoletimRef: null,
  motivo: 'SEM_PRECO_VIGENTE',
  ...extra,
});

interface Chamada {
  url: URL;
  authorization: string | null;
}

describe('GET /exceptions e GET /pendencias', () => {
  let app: INestApplication;
  let base: string;
  let jwt: JwtService;
  const chamadas: Chamada[] = [];
  const logs: string[] = [];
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
      jest
        .spyOn(Logger.prototype, nivel)
        .mockImplementation(
          (...m: unknown[]) => void logs.push(m.map(String).join(' ')),
        );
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
        authorization: new Headers(init?.headers).get('authorization'),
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
      controllers: [ExcecoesController],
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
    logs.length = 0;
    resposta = () => Promise.resolve(Response.json([]));
  });

  const token = (papel: 'AUDITOR' | 'GESTOR', regional?: string) =>
    jwt.signAsync({ sub: 'u1', papel, ...(regional && { regional }) });

  const chamar = (caminho: string, t?: string) =>
    fetchReal(`${base}${caminho}`, {
      headers: t ? { authorization: `Bearer ${t}` } : {},
    });

  describe.each([
    ['/exceptions', '/excecoes', exc],
    ['/pendencias', '/pendencias', pend],
  ])('%s', (rota, rotaA, fabrica) => {
    it('auditor: repassa o token, não envia cdRegional e devolve o que a API devolveu na mesma ordem', async () => {
      const itens = [
        fabrica(3, 'C-002'),
        fabrica(1, 'C-005'),
        fabrica(2, 'C-002'),
      ];
      resposta = () => Promise.resolve(Response.json(itens));
      const t = await token('AUDITOR', 'Sul');
      const res = await chamar(`${rota}?cdContrato=C-002`, t);
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual(itens);
      expect(chamadas).toHaveLength(1);
      expect(chamadas[0].url.pathname).toBe(rotaA);
      expect(chamadas[0].url.searchParams.get('cdRegional')).toBeNull();
      expect(chamadas[0].url.searchParams.get('cdContrato')).toBe('C-002');
      expect(chamadas[0].authorization).toBe(`Bearer ${t}`);
    });

    it('auditor enviando cdRegional recebe 400 e a API não é chamada', async () => {
      const t = await token('AUDITOR', 'Sul');
      for (const r of ['Nordeste', 'Sul']) {
        const res = await chamar(`${rota}?cdRegional=${r}`, t);
        expect(res.status).toBe(400);
      }
      expect(chamadas).toHaveLength(0);
    });

    it('auditor: item de outra regional na resposta vira 502 sem dados', async () => {
      resposta = () =>
        Promise.resolve(
          Response.json([
            fabrica(1, 'C-002', { cdRegional: 'Sul' }),
            fabrica(2, 'C-001', { cdRegional: 'Nordeste' }),
          ]),
        );
      const res = await chamar(rota, await token('AUDITOR', 'Sul'));
      const corpo = await res.text();
      expect(res.status).toBe(502);
      expect(corpo).toContain(MENSAGEM);
      expect(corpo).not.toContain('C-001');
      expect(corpo).not.toContain('C-002');
    });

    it('auditor: item sem cdRegional ou com cdRegional inválido vira 502 sem dados', async () => {
      const t = await token('AUDITOR', 'Sul');
      for (const item of [
        { ...fabrica(2, 'C-002'), cdRegional: undefined },
        fabrica(2, 'C-002', { cdRegional: 5 }),
        fabrica(2, 'C-002', { cdRegional: null }),
      ]) {
        resposta = () =>
          Promise.resolve(Response.json([fabrica(1, 'C-002'), item]));
        const res = await chamar(rota, t);
        const corpo = await res.text();
        expect(res.status).toBe(502);
        expect(corpo).toContain(MENSAGEM);
        expect(corpo).not.toContain('C-002');
      }
    });

    it('auditor: itens da própria regional passam', async () => {
      const itens = [fabrica(1, 'C-002'), fabrica(2, 'C-005')];
      resposta = () => Promise.resolve(Response.json(itens));
      const res = await chamar(rota, await token('AUDITOR', 'Sul'));
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual(itens);
    });

    it('gestor sem cdRegional: não envia filtro de regional', async () => {
      const itens = [
        fabrica(1, 'C-002'),
        fabrica(2, 'C-001', { cdRegional: 'Nordeste' }),
        fabrica(3, 'C-007', { cdRegional: 'Sudeste' }),
      ];
      resposta = () => Promise.resolve(Response.json(itens));
      const t = await token('GESTOR');
      const res = await chamar(rota, t);
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual(itens);
      expect(chamadas[0].url.search).toBe('');
      expect(chamadas[0].authorization).toBe(`Bearer ${t}`);
    });

    it('gestor com cdRegional e cdContrato: repassa os dois filtros', async () => {
      const res = await chamar(
        `${rota}?cdRegional=Sudeste&cdContrato=C-001`,
        await token('GESTOR'),
      );
      expect(res.status).toBe(200);
      expect(chamadas[0].url.searchParams.get('cdRegional')).toBe('Sudeste');
      expect(chamadas[0].url.searchParams.get('cdContrato')).toBe('C-001');
    });

    it('sem token ou com token inválido recebe 401 e a API não é chamada', async () => {
      expect((await chamar(rota)).status).toBe(401);
      expect((await chamar(rota, 'lixo.lixo.lixo')).status).toBe(401);
      const outro = new JwtService({
        secret: 'outro-segredo-com-mais-de-32-caracteres!!',
      });
      const falso = await outro.signAsync(
        { sub: 'u', papel: 'GESTOR' },
        { expiresIn: '1h' },
      );
      expect((await chamar(rota, falso)).status).toBe(401);
      expect(chamadas).toHaveLength(0);
    });

    it.each([
      'cdContrato=a%20b',
      'cdContrato=' + 'a'.repeat(31),
      'cdContrato=',
      'cdContrato=C-1;drop',
      'cdContrato=C-1&cdContrato=C-2',
      'outro=1',
    ])('filtro inválido (%s) recebe 400', async (consulta) => {
      const res = await chamar(`${rota}?${consulta}`, await token('GESTOR'));
      expect(res.status).toBe(400);
      expect(chamadas).toHaveLength(0);
    });

    it('cdRegional com formato inválido recebe 400 para o gestor', async () => {
      const res = await chamar(
        `${rota}?cdRegional=Sul%20x`,
        await token('GESTOR'),
      );
      expect(res.status).toBe(400);
      expect(chamadas).toHaveLength(0);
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
        () => Promise.resolve(Response.json({ erro: 'x' })),
      ],
      [
        'corpo inválido',
        () => Promise.resolve(new Response('<html>', { status: 200 })),
      ],
    ])('%s', (_nome, falha) => {
      it('vira 502 com mensagem fixa e sem vazar detalhes', async () => {
        resposta = falha;
        const t = await token('GESTOR');
        const res = await chamar(rota, t);
        const corpo = await res.text();
        expect(res.status).toBe(502);
        expect(JSON.parse(corpo)).toMatchObject({ message: MENSAGEM });
        for (const proibido of [
          'segredo',
          'proibido-interno',
          'detalhe-interno',
          'stack-interna',
          'ECONNREFUSED',
          'limite interno',
          'a-api',
          t,
        ]) {
          expect(corpo).not.toContain(proibido);
        }
      });
    });

    it('não registra o token em log', async () => {
      resposta = () => Promise.reject(new Error('falha'));
      const t = await token('AUDITOR', 'Sul');
      await chamar(rota, t);
      await chamar(`${rota}?cdRegional=Sul`, t);
      expect(logs.join('\n')).not.toContain(t);
    });
  });

  it('exceção sem obsoleta booleano vira 502', async () => {
    resposta = () =>
      Promise.resolve(
        Response.json([exc(1, 'C-002', { obsoleta: undefined })]),
      );
    const res = await chamar('/exceptions', await token('GESTOR'));
    expect(res.status).toBe(502);
  });
});
