import type { Response } from 'express';

export async function streamResponse(
  res: Response,
  generate: (signal: AbortSignal) => AsyncGenerator<string>,
  unavailable: string,
  interrupted: string,
): Promise<'ok' | 'error' | 'cancelled'> {
  const controller = new AbortController();
  res.on('close', () => controller.abort());
  let result: 'ok' | 'error' | 'cancelled' = 'ok';
  try {
    for await (const text of generate(controller.signal)) {
      if (controller.signal.aborted || res.destroyed) break;
      if (!res.headersSent) {
        res.status(200);
        res.setHeader('content-type', 'text/plain; charset=utf-8');
        res.setHeader('cache-control', 'no-store');
        res.setHeader('x-accel-buffering', 'no');
      }
      res.write(text);
      if (text === interrupted) result = 'error';
    }
  } catch {
    if (controller.signal.aborted) {
      res.end();
      return 'cancelled';
    }
    result = 'error';
    if (!res.headersSent) {
      res.status(502).json({ statusCode: 502, message: unavailable });
      return result;
    }
    if (!controller.signal.aborted) res.write(interrupted);
  }
  if (controller.signal.aborted) result = 'cancelled';
  res.end();
  return result;
}
