import { ServiceUnavailableException } from '@nestjs/common';
import { HealthController } from './health.controller';
import { UpstreamService } from './upstream.service';

const upstreamWith = (isReachable: () => Promise<boolean>): UpstreamService =>
  ({ isReachable }) as UpstreamService;

describe('HealthController', () => {
  it('retorna status ok quando a trilhaA responde', async () => {
    const controller = new HealthController(
      upstreamWith(() => Promise.resolve(true)),
    );
    await expect(controller.check()).resolves.toEqual({ status: 'ok' });
  });

  it('lança ServiceUnavailableException quando a trilhaA não responde', async () => {
    const controller = new HealthController(
      upstreamWith(() => Promise.resolve(false)),
    );
    await expect(controller.check()).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('lança ServiceUnavailableException quando a verificação rejeita', async () => {
    const controller = new HealthController(
      upstreamWith(() => Promise.reject(new Error('boom http://a-api:3001'))),
    );
    await expect(controller.check()).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('a mensagem de erro não contém a URL da trilhaA', async () => {
    const controller = new HealthController(
      upstreamWith(() => Promise.reject(new Error('fail http://a-api:3001'))),
    );
    const error = await controller.check().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ServiceUnavailableException);
    const message = (error as ServiceUnavailableException).message;
    expect(message).toBe('upstream unavailable');
    expect(
      JSON.stringify((error as ServiceUnavailableException).getResponse()),
    ).not.toContain('a-api');
  });
});
