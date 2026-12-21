import { Logger } from '@nestjs/common';
import { setTimeout as sleep } from 'node:timers/promises';
import { streamGemini } from './gemini';

export class AiUnavailable extends Error {}

export const MOCK_LATENCY_MS = 5500;
const MOCK_CHUNKS = 22;

export interface AiRequest {
  mode: 'mock' | 'real';
  key: string;
  model: string;
  system: string;
  prompt: string;
  notice: string;
  interrupted: string;
  mock: () => string;
  signal: AbortSignal;
  logger: Logger;
}

export function chunks(text: string, count: number): string[] {
  const size = Math.ceil(text.length / count);
  return Array.from({ length: Math.ceil(text.length / size) }, (_, i) =>
    text.slice(i * size, (i + 1) * size),
  );
}

const logFailure = (logger: Logger, error: unknown): void => {
  logger.warn(
    error instanceof Error && error.message.startsWith('gemini ')
      ? error.message
      : error instanceof Error
        ? error.name
        : 'gemini failure',
  );
};

export async function* aiFlow(p: AiRequest): AsyncGenerator<string> {
  if (p.mode !== 'real') {
    yield p.notice;
    const parts = chunks(p.mock(), MOCK_CHUNKS);
    for (const part of parts) {
      await sleep(MOCK_LATENCY_MS / parts.length, undefined, {
        signal: p.signal,
      });
      yield part;
    }
    return;
  }
  const gemini = streamGemini(p.key, p.model, p.system, p.prompt, p.signal);
  let first: IteratorResult<string>;
  try {
    first = await gemini.next();
  } catch (error) {
    if (!p.signal.aborted) logFailure(p.logger, error);
    throw new AiUnavailable();
  }
  if (first.done) {
    p.logger.warn('gemini returned no text');
    throw new AiUnavailable();
  }
  yield p.notice;
  yield first.value;
  try {
    for await (const text of gemini) yield text;
  } catch (error) {
    if (p.signal.aborted) return;
    logFailure(p.logger, error);
    yield p.interrupted;
  }
}
