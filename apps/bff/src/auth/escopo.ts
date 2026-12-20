import { BadGatewayException } from '@nestjs/common';
import { MENSAGEM_INDISPONIVEL } from '../a-client/a-client';
import type { UsuarioAutenticado } from './usuario-autenticado';

export const tokenDe = (authorization: string): string =>
  authorization.split(' ')[1];

export function garantirRegional<T extends { cdRegional: string }>(
  usuario: UsuarioAutenticado,
  itens: T[],
): T[] {
  if (
    usuario.papel === 'AUDITOR' &&
    itens.some((item) => item.cdRegional !== usuario.regional)
  ) {
    throw new BadGatewayException(MENSAGEM_INDISPONIVEL);
  }
  return itens;
}
