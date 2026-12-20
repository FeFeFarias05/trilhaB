import type { Response } from 'express';

export async function transmitir(
  res: Response,
  gerar: (sinal: AbortSignal) => AsyncGenerator<string>,
  indisponivel: string,
  interrompida: string,
): Promise<'ok' | 'erro' | 'cancelada'> {
  const controle = new AbortController();
  res.on('close', () => controle.abort());
  let resultado: 'ok' | 'erro' | 'cancelada' = 'ok';
  try {
    for await (const texto of gerar(controle.signal)) {
      if (controle.signal.aborted || res.destroyed) break;
      if (!res.headersSent) {
        res.status(200);
        res.setHeader('content-type', 'text/plain; charset=utf-8');
        res.setHeader('cache-control', 'no-store');
        res.setHeader('x-accel-buffering', 'no');
      }
      res.write(texto);
      if (texto === interrompida) resultado = 'erro';
    }
  } catch {
    if (controle.signal.aborted) {
      res.end();
      return 'cancelada';
    }
    resultado = 'erro';
    if (!res.headersSent) {
      res.status(502).json({ statusCode: 502, message: indisponivel });
      return resultado;
    }
    if (!controle.signal.aborted) res.write(interrompida);
  }
  if (controle.signal.aborted) resultado = 'cancelada';
  res.end();
  return resultado;
}
