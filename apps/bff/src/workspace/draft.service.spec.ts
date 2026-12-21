import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { WorkspaceA } from '../a-client/types';
import { EnvVars } from '../config/env.validation';
import { DRAFT_NOTICE, DRAFT_INTERRUPTED } from './draft';
import { AiUnavailable } from '../ai/ai-flow';
import { DraftService } from './draft.service';

const workspace: WorkspaceA = {
  exception: {
    id: 7,
    contractCode: 'C-002',
    regionCode: 'Sul',
    movementId: 70,
    code: 'E1',
    severity: 'MEDIUM',
    direction: 'ABOVE',
    chargedAmount: '1100.00',
    dueAmount: '1000.00',
    difference: '100.00',
    status: 'OPEN',
    obsolete: false,
    calculationMemo: { steps: ['Preço vigente em 2026-04-10: R$ 10,00'] },
  },
  serviceDate: '2026-04-10',
  timeline: {},
  clause: {
    type: 'PRICE',
    text: 'Cláusula 3ª — Preço. O preço unitário é de R$ 10,00. Assina 123.456.789-09.',
    fileName: 'c.pdf',
  },
  noClauseReason: null,
};

const service = (mode: 'mock' | 'real') =>
  new DraftService({
    get: (key: string) =>
      ({
        GEMINI_MODE: mode,
        GEMINI_API_KEY: 'chave-de-teste-com-mais-de-20',
        GEMINI_MODEL: 'gemini-3.5-flash-lite',
      })[key],
  } as unknown as ConfigService<EnvVars, true>);

const sse = (texts: string[], errorAtEnd = false, end = 'STOP') => {
  const code = new TextEncoder();
  const queue = texts.map((t, i) =>
    code.encode(
      `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: t }] }, ...(i === texts.length - 1 && { finishReason: end }) }] })}\r\n\r\n`,
    ),
  );
  return new Response(
    new ReadableStream<Uint8Array>({
      pull(controller) {
        const next = queue.shift();
        if (next) controller.enqueue(next);
        else if (errorAtEnd) controller.error(new Error('queda'));
        else controller.close();
      },
    }),
    { status: 200, headers: { 'content-type': 'text/event-stream' } },
  );
};

const collect = async (generator: AsyncGenerator<string>) => {
  const parts: string[] = [];
  for await (const p of generator) parts.push(p);
  return parts;
};

describe('DraftService', () => {
  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  it('mock: começa com o aviso e espalha a minuta em vários pedaços por 5 a 6 s', async () => {
    const start = Date.now();
    const parts = await collect(
      service('mock').generate(workspace, new AbortController().signal),
    );
    const duration = Date.now() - start;
    expect(parts[0]).toBe(DRAFT_NOTICE);
    expect(parts.length).toBeGreaterThan(10);
    expect(duration).toBeGreaterThanOrEqual(5000);
    expect(duration).toBeLessThanOrEqual(6500);
    const text = parts.join('');
    expect(text).toContain('C-002');
    expect(text).toContain('R$ 100,00');
    expect(text).toContain('10/04/2026');
    expect(text).toContain('Cláusula 3ª');
  }, 10000);

  it('real: repassa os pedaços do Gemini e não envia regional nem e-mail', async () => {
    const spy = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(sse(['Assunto: ', 'divergência']));
    const parts = await collect(
      service('real').generate(workspace, new AbortController().signal),
    );
    expect(parts).toEqual([DRAFT_NOTICE, 'Assunto: ', 'divergência']);
    const [url, init] = spy.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:streamGenerateContent?alt=sse',
    );
    expect(new Headers(init.headers).get('x-goog-api-key')).toBe(
      'chave-de-teste-com-mais-de-20',
    );
    const body = init.body as string;
    expect(body).toContain('C-002');
    expect(body).not.toContain('Sul');
    expect(body).not.toMatch(/@/);
    expect(body).not.toContain('123.456.789-09');
    expect(body).toContain('[CPF]');
  });

  it('real: falha antes do primeiro pedaço vira erro, sem mock', async () => {
    jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response('erro', { status: 500 }));
    await expect(
      collect(
        service('real').generate(workspace, new AbortController().signal),
      ),
    ).rejects.toBeInstanceOf(AiUnavailable);
  });

  it('real: falha no meio encerra com minuta interrompida', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(sse(['Assunto: '], true));
    const parts = await collect(
      service('real').generate(workspace, new AbortController().signal),
    );
    expect(parts).toEqual([DRAFT_NOTICE, 'Assunto: ', DRAFT_INTERRUPTED]);
  });

  it('real: resposta truncada encerra com minuta interrompida', async () => {
    jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(sse(['Assunto: '], false, 'MAX_TOKENS'));
    const parts = await collect(
      service('real').generate(workspace, new AbortController().signal),
    );
    expect(parts).toEqual([DRAFT_NOTICE, 'Assunto: ', DRAFT_INTERRUPTED]);
  });

  it('real: resposta vazia vira erro, sem mock', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(sse([''], false, 'STOP'));
    await expect(
      collect(
        service('real').generate(workspace, new AbortController().signal),
      ),
    ).rejects.toBeInstanceOf(AiUnavailable);
  });

  it('real: os fatos vão entre delimitadores e o log não leva conteúdo', async () => {
    const notice = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    const spy = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(
        new Response(
          'data: {"candidates":[{"content":{"parts":[{"text":"segredo da minuta',
          { status: 200 },
        ),
      );
    await expect(
      collect(
        service('real').generate(workspace, new AbortController().signal),
      ),
    ).rejects.toBeInstanceOf(AiUnavailable);
    const body = (spy.mock.calls[0] as [string, RequestInit])[1].body as string;
    expect(body).toContain('<<<FATOS');
    expect(body).toContain('FATOS>>>');
    expect(notice).toHaveBeenCalledWith('SyntaxError');
  });

  it('cancelar interrompe o mock sem erro', async () => {
    const controller = new AbortController();
    const generator = service('mock').generate(workspace, controller.signal);
    expect((await generator.next()).value).toBe(DRAFT_NOTICE);
    controller.abort();
    await expect(collect(generator)).rejects.toThrow();
  });
});
