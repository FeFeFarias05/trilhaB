import { ConfigService } from '@nestjs/config';
import { EnvVars } from '../config/env.validation';
import { UpstreamService } from './upstream.service';

const config = {
  get: () => 'http://a-api:3001',
} as unknown as ConfigService<EnvVars, true>;

describe('UpstreamService', () => {
  const service = new UpstreamService(config);
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('retorna true quando a trilhaA responde 200 em /health', async () => {
    const fetchMock = jest
      .fn<Promise<{ status: number }>, [string]>()
      .mockResolvedValue({ status: 200 });
    global.fetch = fetchMock as unknown as typeof fetch;
    await expect(service.isReachable()).resolves.toBe(true);
    expect(fetchMock).toHaveBeenCalledWith(
      'http://a-api:3001/health',
      expect.objectContaining({
        signal: expect.any(AbortSignal) as AbortSignal,
      }),
    );
  });

  it('retorna false quando o status não é 200', async () => {
    global.fetch = jest.fn().mockResolvedValue({ status: 503 });
    await expect(service.isReachable()).resolves.toBe(false);
  });

  it.each([200, 503])(
    'cancela o corpo da resposta com status %i',
    async (status) => {
      const cancel = jest.fn();
      global.fetch = jest.fn().mockResolvedValue({ status, body: { cancel } });
      await service.isReachable();
      expect(cancel).toHaveBeenCalledTimes(1);
    },
  );

  it('retorna false quando a requisição falha', async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error('down'));
    await expect(service.isReachable()).resolves.toBe(false);
  });

  it('retorna false quando passa do timeout', async () => {
    global.fetch = jest.fn((_url: string, init: RequestInit) => {
      return new Promise((_resolve, reject) => {
        init.signal?.addEventListener('abort', () =>
          reject(new Error('timeout')),
        );
      });
    }) as unknown as typeof fetch;
    const started = Date.now();
    await expect(service.isReachable()).resolves.toBe(false);
    expect(Date.now() - started).toBeLessThan(2500);
  });
});
