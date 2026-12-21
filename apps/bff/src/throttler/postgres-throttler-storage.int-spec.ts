import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { PostgresThrottlerStorage } from './postgres-throttler-storage';

const TTL = 60000;

describe('limite compartilhado entre instâncias (Postgres real)', () => {
  const prisma = new PrismaClient();
  const a = new PostgresThrottlerStorage(prisma);
  const b = new PostgresThrottlerStorage(prisma);
  const prefix = `int-${randomUUID()}`;
  const hit = (storage: PostgresThrottlerStorage, key: string) =>
    storage.increment(`${prefix}:${key}`, TTL, 20);

  afterAll(async () => {
    await prisma.rateLimit.deleteMany({
      where: { key: { startsWith: prefix } },
    });
    await prisma.$disconnect();
  });

  afterEach(() => jest.restoreAllMocks());

  it('o 21º pedido vindo de duas instâncias é bloqueado; outra chave conta à parte; a janela seguinte recomeça', async () => {
    const start = Math.floor(Date.now() / TTL) * TTL + TTL;
    const now = jest.spyOn(Date, 'now').mockReturnValue(start + 1000);
    const results = [];
    for (let i = 0; i < 21; i++) results.push(await hit(i % 2 ? a : b, 'u1'));
    expect(results.slice(0, 20).every((r) => !r.isBlocked)).toBe(true);
    expect(results[20]).toMatchObject({ totalHits: 21, isBlocked: true });
    expect(await hit(a, 'u2')).toMatchObject({
      totalHits: 1,
      isBlocked: false,
    });
    now.mockReturnValue(start + TTL + 1000);
    expect(await hit(b, 'u1')).toMatchObject({
      totalHits: 1,
      isBlocked: false,
    });
  });

  it('25 pedidos simultâneos deixam passar exatamente 20', async () => {
    jest
      .spyOn(Date, 'now')
      .mockReturnValue(Math.floor(Date.now() / TTL) * TTL + TTL + 1000);
    const results = await Promise.all(
      Array.from({ length: 25 }, (_, i) => hit(i % 2 ? a : b, 'burst')),
    );
    expect(results.filter((r) => !r.isBlocked)).toHaveLength(20);
    expect(results.map((r) => r.totalHits).sort((x, y) => x - y)).toEqual(
      Array.from({ length: 25 }, (_, i) => i + 1),
    );
  });
});
