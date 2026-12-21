import { BadGatewayException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EnvVars } from '../config/env.validation';
import { AClient } from './a-client';

const exception = {
  id: 1,
  contractCode: 'C-1',
  movementId: 10,
  code: 'E1',
  regionCode: 'Sul',
  obsolete: false,
};

describe('AClient', () => {
  const values: Record<string, string> = { A_API_URL: 'http://a-api:3001/' };
  const config = {
    get: (key: string) => values[key],
  } as unknown as ConfigService<EnvVars, true>;
  const client = new AClient(config);

  afterEach(() => jest.restoreAllMocks());

  it('monta o cabeçalho a partir do token, envia só os filtros definidos e não segue redirecionamento', async () => {
    const spy = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(Response.json([exception]));
    await expect(
      client.listExceptions('abc', { contractCode: 'C-1' }),
    ).resolves.toEqual([exception]);
    const [url, init] = spy.mock.calls[0];
    expect((url as URL).href).toBe(
      'http://a-api:3001/exceptions?contractCode=C-1',
    );
    expect(new Headers(init?.headers).get('authorization')).toBe('Bearer abc');
    expect(init?.redirect).toBe('error');
  });

  it('passa um AbortSignal de 5s ao fetch e rejeita quando o fetch nunca responde', async () => {
    const real = AbortSignal.timeout.bind(AbortSignal);
    const timeout = jest
      .spyOn(AbortSignal, 'timeout')
      .mockImplementation(() => real(20));
    let signal: AbortSignal | null | undefined;
    jest.spyOn(globalThis, 'fetch').mockImplementation((_url, init) => {
      signal = init?.signal;
      return new Promise<Response>((_resolve, reject) => {
        if (!signal) {
          reject(new Error('sem signal'));
          return;
        }
        signal.addEventListener('abort', () => reject(new Error('abortado')));
      });
    });
    await expect(client.listExceptions('abc', {})).rejects.toThrow(
      BadGatewayException,
    );
    expect(signal).toBeInstanceOf(AbortSignal);
    expect(signal?.aborted).toBe(true);
    expect(timeout).toHaveBeenCalledWith(5000);
  });

  it('falha de rede vira 502', async () => {
    jest.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('x'));
    await expect(client.listPendingItems('abc', {})).rejects.toThrow(
      BadGatewayException,
    );
  });

  it('corpo fora do formato vira 502', async () => {
    for (const body of [
      [{ ...exception, regionCode: undefined }],
      [{ ...exception, regionCode: 7 }],
      [null],
      ['texto'],
      [{ ...exception, id: 'x' }],
    ]) {
      jest
        .spyOn(globalThis, 'fetch')
        .mockResolvedValueOnce(Response.json(body));
      await expect(client.listExceptions('abc', {})).rejects.toThrow(
        BadGatewayException,
      );
    }
  });

  it('em resposta não 2xx registra só o status e a rota', async () => {
    const notice = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response('corpo-secreto', { status: 500 }));
    await expect(client.listExceptions('tok-secreto', {})).rejects.toThrow(
      BadGatewayException,
    );
    expect(notice.mock.calls).toEqual([['exceptions responded 500']]);
  });
});
