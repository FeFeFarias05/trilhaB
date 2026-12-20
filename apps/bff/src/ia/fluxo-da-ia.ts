import { Logger } from '@nestjs/common';
import { setTimeout as esperar } from 'node:timers/promises';
import { streamGemini } from './gemini';

export class IaIndisponivel extends Error {}

export const LATENCIA_MOCK_MS = 5500;
const PEDACOS_MOCK = 22;

export interface PedidoIa {
  modo: 'mock' | 'real';
  chave: string;
  modelo: string;
  sistema: string;
  prompt: string;
  aviso: string;
  interrompida: string;
  mock: () => string;
  sinal: AbortSignal;
  logger: Logger;
}

export function pedacos(texto: string, quantidade: number): string[] {
  const tamanho = Math.ceil(texto.length / quantidade);
  return Array.from({ length: Math.ceil(texto.length / tamanho) }, (_, i) =>
    texto.slice(i * tamanho, (i + 1) * tamanho),
  );
}

const registrar = (logger: Logger, erro: unknown): void => {
  logger.warn(
    erro instanceof Error && erro.message.startsWith('gemini ')
      ? erro.message
      : erro instanceof Error
        ? erro.name
        : 'falha no gemini',
  );
};

export async function* fluxoDaIa(p: PedidoIa): AsyncGenerator<string> {
  if (p.modo !== 'real') {
    yield p.aviso;
    const partes = pedacos(p.mock(), PEDACOS_MOCK);
    for (const parte of partes) {
      await esperar(LATENCIA_MOCK_MS / partes.length, undefined, {
        signal: p.sinal,
      });
      yield parte;
    }
    return;
  }
  const gemini = streamGemini(p.chave, p.modelo, p.sistema, p.prompt, p.sinal);
  let primeiro: IteratorResult<string>;
  try {
    primeiro = await gemini.next();
  } catch (erro) {
    if (!p.sinal.aborted) registrar(p.logger, erro);
    throw new IaIndisponivel();
  }
  if (primeiro.done) {
    p.logger.warn('gemini sem texto');
    throw new IaIndisponivel();
  }
  yield p.aviso;
  yield primeiro.value;
  try {
    for await (const texto of gemini) yield texto;
  } catch (erro) {
    if (p.sinal.aborted) return;
    registrar(p.logger, erro);
    yield p.interrompida;
  }
}
