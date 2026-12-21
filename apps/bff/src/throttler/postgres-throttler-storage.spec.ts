import { ServiceUnavailableException } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { PostgresThrottlerStorage } from './postgres-throttler-storage';

function setup(query: jest.Mock) {
  const execute = jest.fn().mockResolvedValue(0);
  const prisma = {
    $queryRaw: query,
    $executeRaw: execute,
  } as unknown as PrismaClient;
  return { storage: new PostgresThrottlerStorage(prisma), execute };
}

describe('PostgresThrottlerStorage', () => {
  afterEach(() => jest.restoreAllMocks());

  it('usa a janela fixa floor(agora/ttl) e devolve o tempo até ela acabar', async () => {
    jest.spyOn(Date, 'now').mockReturnValue(125500);
    const query = jest.fn().mockResolvedValue([{ hits: 3 }]);
    const { storage } = setup(query);
    const record = await storage.increment('k', 60000, 10);
    expect(query.mock.calls[0]).toContain('k');
    expect(query.mock.calls[0]).toContainEqual(new Date(120000));
    expect(record).toEqual({
      totalHits: 3,
      timeToExpire: 55,
      isBlocked: false,
      timeToBlockExpire: 0,
    });
  });

  it('bloqueia quando a contagem passa do limite', async () => {
    jest.spyOn(Date, 'now').mockReturnValue(170000);
    const { storage } = setup(jest.fn().mockResolvedValue([{ hits: 21 }]));
    const record = await storage.increment('k', 60000, 20);
    expect(record.isBlocked).toBe(true);
    expect(record.timeToBlockExpire).toBe(10);
    const atLimit = setup(jest.fn().mockResolvedValue([{ hits: 20 }]));
    expect((await atLimit.storage.increment('k', 60000, 20)).isBlocked).toBe(
      false,
    );
  });

  it('nega com 503 se o banco falhar', async () => {
    const { storage } = setup(jest.fn().mockRejectedValue(new Error('down')));
    await expect(storage.increment('k', 60000, 20)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('limpa janelas vencidas no máximo uma vez por minuto, sem afetar a contagem', async () => {
    const now = jest.spyOn(Date, 'now').mockReturnValue(200000);
    const { storage, execute } = setup(
      jest.fn().mockResolvedValue([{ hits: 1 }]),
    );
    execute.mockRejectedValue(new Error('down'));
    const record = await storage.increment('k', 60000, 20);
    await storage.increment('k', 60000, 20);
    expect(record.isBlocked).toBe(false);
    expect(execute).toHaveBeenCalledTimes(1);
    expect(execute.mock.calls[0]).toContainEqual(new Date(140000));
    now.mockReturnValue(260000);
    await storage.increment('k', 60000, 20);
    expect(execute).toHaveBeenCalledTimes(2);
  });
});
