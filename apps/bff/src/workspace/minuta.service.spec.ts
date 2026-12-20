import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { WorkspaceA } from '../a-client/tipos';
import { EnvVars } from '../config/env.validation';
import { AVISO_RASCUNHO, MINUTA_INTERROMPIDA } from './minuta';
import { MinutaService } from './minuta.service';

const workspace: WorkspaceA = {
  excecao: {
    id: 7,
    cdContrato: 'C-002',
    cdRegional: 'Sul',
    idMovimento: 70,
    codigo: 'E1',
    gravidade: 'MEDIA',
    sentido: 'A_MAIOR',
    valorCobrado: '1100.00',
    valorDevido: '1000.00',
    diferenca: '100.00',
    status: 'ABERTA',
    obsoleta: false,
    memoriaCalculo: { passos: ['Preço vigente em 2026-04-10: R$ 10,00'] },
  },
  competencia: '2026-04-10',
  linhaDoTempo: {},
  clausula: {
    tipo: 'PRECO',
    texto:
      'Cláusula 3ª — Preço. O preço unitário é de R$ 10,00. Assina 123.456.789-09.',
    nmArquivo: 'c.pdf',
  },
  semClausula: null,
};

const servico = (modo: 'mock' | 'real') =>
  new MinutaService({
    get: (chave: string) =>
      ({
        GEMINI_MODE: modo,
        GEMINI_API_KEY: 'chave-de-teste-com-mais-de-20',
        GEMINI_MODEL: 'gemini-3.5-flash-lite',
      })[chave],
  } as unknown as ConfigService<EnvVars, true>);

const sse = (textos: string[], erroNoFim = false, fim = 'STOP') => {
  const cod = new TextEncoder();
  const fila = textos.map((t, i) =>
    cod.encode(
      `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: t }] }, ...(i === textos.length - 1 && { finishReason: fim }) }] })}\r\n\r\n`,
    ),
  );
  return new Response(
    new ReadableStream<Uint8Array>({
      pull(controle) {
        const proximo = fila.shift();
        if (proximo) controle.enqueue(proximo);
        else if (erroNoFim) controle.error(new Error('queda'));
        else controle.close();
      },
    }),
    { status: 200, headers: { 'content-type': 'text/event-stream' } },
  );
};

const coletar = async (gerador: AsyncGenerator<string>) => {
  const partes: string[] = [];
  for await (const p of gerador) partes.push(p);
  return partes;
};

describe('MinutaService', () => {
  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  it('mock: começa com o aviso e espalha a minuta em vários pedaços por 5 a 6 s', async () => {
    const inicio = Date.now();
    const partes = await coletar(
      servico('mock').gerar(workspace, new AbortController().signal),
    );
    const duracao = Date.now() - inicio;
    expect(partes[0]).toBe(AVISO_RASCUNHO);
    expect(partes.length).toBeGreaterThan(10);
    expect(duracao).toBeGreaterThanOrEqual(5000);
    expect(duracao).toBeLessThanOrEqual(6500);
    const texto = partes.join('');
    expect(texto).toContain('C-002');
    expect(texto).toContain('R$ 100,00');
    expect(texto).toContain('10/04/2026');
    expect(texto).toContain('Cláusula 3ª');
  }, 10000);

  it('real: repassa os pedaços do Gemini e não envia regional nem e-mail', async () => {
    const espiao = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(sse(['Assunto: ', 'divergência']));
    const partes = await coletar(
      servico('real').gerar(workspace, new AbortController().signal),
    );
    expect(partes).toEqual([AVISO_RASCUNHO, 'Assunto: ', 'divergência']);
    const [url, init] = espiao.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:streamGenerateContent?alt=sse',
    );
    expect(new Headers(init.headers).get('x-goog-api-key')).toBe(
      'chave-de-teste-com-mais-de-20',
    );
    const corpo = init.body as string;
    expect(corpo).toContain('C-002');
    expect(corpo).not.toContain('Sul');
    expect(corpo).not.toMatch(/@/);
    expect(corpo).not.toContain('123.456.789-09');
    expect(corpo).toContain('[CPF]');
  });

  it('real: falha antes do primeiro pedaço cai no mock', async () => {
    jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response('erro', { status: 500 }));
    const partes = await coletar(
      servico('real').gerar(workspace, new AbortController().signal),
    );
    expect(partes[0]).toBe(AVISO_RASCUNHO);
    expect(partes.join('')).toContain('Equipe de Auditoria Contratual');
  }, 10000);

  it('real: falha no meio encerra com minuta interrompida', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(sse(['Assunto: '], true));
    const partes = await coletar(
      servico('real').gerar(workspace, new AbortController().signal),
    );
    expect(partes).toEqual([AVISO_RASCUNHO, 'Assunto: ', MINUTA_INTERROMPIDA]);
  });

  it('real: resposta truncada encerra com minuta interrompida', async () => {
    jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(sse(['Assunto: '], false, 'MAX_TOKENS'));
    const partes = await coletar(
      servico('real').gerar(workspace, new AbortController().signal),
    );
    expect(partes).toEqual([AVISO_RASCUNHO, 'Assunto: ', MINUTA_INTERROMPIDA]);
  });

  it('real: resposta vazia cai no mock', async () => {
    jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(sse([''], false, 'SAFETY'));
    const partes = await coletar(
      servico('real').gerar(workspace, new AbortController().signal),
    );
    expect(partes.join('')).toContain('Equipe de Auditoria Contratual');
  }, 10000);

  it('real: os fatos vão entre delimitadores e o log não leva conteúdo', async () => {
    const aviso = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    const espiao = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(
        new Response(
          'data: {"candidates":[{"content":{"parts":[{"text":"segredo da minuta',
          { status: 200 },
        ),
      );
    await coletar(
      servico('real').gerar(workspace, new AbortController().signal),
    );
    const corpo = (espiao.mock.calls[0] as [string, RequestInit])[1]
      .body as string;
    expect(corpo).toContain('<<<FATOS');
    expect(corpo).toContain('FATOS>>>');
    expect(aviso).toHaveBeenCalledWith('SyntaxError');
  }, 10000);

  it('cancelar interrompe o mock sem erro', async () => {
    const controle = new AbortController();
    const gerador = servico('mock').gerar(workspace, controle.signal);
    expect((await gerador.next()).value).toBe(AVISO_RASCUNHO);
    controle.abort();
    await expect(coletar(gerador)).rejects.toThrow();
  });
});
