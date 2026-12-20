import { BadGatewayException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EnvVars } from '../config/env.validation';
import { AClient } from './a-client';

const excecao = {
  id: 1,
  cdContrato: 'C-1',
  idMovimento: 10,
  codigo: 'E1',
  cdRegional: 'Sul',
  obsoleta: false,
};

describe('AClient', () => {
  const valores: Record<string, string> = { A_API_URL: 'http://a-api:3001/' };
  const config = {
    get: (chave: string) => valores[chave],
  } as unknown as ConfigService<EnvVars, true>;
  const cliente = new AClient(config);

  afterEach(() => jest.restoreAllMocks());

  it('monta o cabeçalho a partir do token, envia só os filtros definidos e não segue redirecionamento', async () => {
    const espiao = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(Response.json([excecao]));
    await expect(
      cliente.listarExcecoes('abc', { cdContrato: 'C-1' }),
    ).resolves.toEqual([excecao]);
    const [url, init] = espiao.mock.calls[0];
    expect((url as URL).href).toBe('http://a-api:3001/excecoes?cdContrato=C-1');
    expect(new Headers(init?.headers).get('authorization')).toBe('Bearer abc');
    expect(init?.redirect).toBe('error');
  });

  it('passa um AbortSignal de 5s ao fetch e rejeita quando o fetch nunca responde', async () => {
    const real = AbortSignal.timeout.bind(AbortSignal);
    const timeout = jest
      .spyOn(AbortSignal, 'timeout')
      .mockImplementation(() => real(20));
    let sinal: AbortSignal | null | undefined;
    jest.spyOn(globalThis, 'fetch').mockImplementation((_url, init) => {
      sinal = init?.signal;
      return new Promise<Response>((_resolve, rejeitar) => {
        if (!sinal) {
          rejeitar(new Error('sem signal'));
          return;
        }
        sinal.addEventListener('abort', () => rejeitar(new Error('abortado')));
      });
    });
    await expect(cliente.listarExcecoes('abc', {})).rejects.toThrow(
      BadGatewayException,
    );
    expect(sinal).toBeInstanceOf(AbortSignal);
    expect(sinal?.aborted).toBe(true);
    expect(timeout).toHaveBeenCalledWith(5000);
  });

  it('falha de rede vira 502', async () => {
    jest.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('x'));
    await expect(cliente.listarPendencias('abc', {})).rejects.toThrow(
      BadGatewayException,
    );
  });

  it('corpo fora do formato vira 502', async () => {
    for (const corpo of [
      [{ ...excecao, cdRegional: undefined }],
      [{ ...excecao, cdRegional: 7 }],
      [null],
      ['texto'],
      [{ ...excecao, id: 'x' }],
    ]) {
      jest
        .spyOn(globalThis, 'fetch')
        .mockResolvedValueOnce(Response.json(corpo));
      await expect(cliente.listarExcecoes('abc', {})).rejects.toThrow(
        BadGatewayException,
      );
    }
  });

  it('em resposta não 2xx registra só o status e a rota', async () => {
    const aviso = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response('corpo-secreto', { status: 500 }));
    await expect(cliente.listarExcecoes('tok-secreto', {})).rejects.toThrow(
      BadGatewayException,
    );
    expect(aviso.mock.calls).toEqual([['excecoes respondeu 500']]);
  });
});
