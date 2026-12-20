import { BadGatewayException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EnvVars } from '../config/env.validation';
import { AClient } from './a-client';

describe('AClient', () => {
  const config = {
    get: () => 'http://a-api:3001/',
  } as unknown as ConfigService<EnvVars, true>;
  const cliente = new AClient(config);

  afterEach(() => jest.restoreAllMocks());

  it('usa timeout de 5s e envia só os filtros definidos', async () => {
    const espiao = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(Response.json([]));
    const timeout = jest.spyOn(AbortSignal, 'timeout');
    await cliente.listarExcecoes('Bearer abc', { cdContrato: 'C-1' });
    const [url, init] = espiao.mock.calls[0];
    expect((url as URL).href).toBe('http://a-api:3001/excecoes?cdContrato=C-1');
    expect(new Headers(init?.headers).get('authorization')).toBe('Bearer abc');
    expect(timeout).toHaveBeenCalledWith(5000);
  });

  it('falha de rede vira 502', async () => {
    jest.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('x'));
    await expect(cliente.listarPendencias('Bearer abc', {})).rejects.toThrow(
      BadGatewayException,
    );
  });
});
