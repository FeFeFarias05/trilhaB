import {
  BadGatewayException,
  BadRequestException,
  Controller,
  Get,
  Headers,
  Query,
} from '@nestjs/common';
import { AClient, MENSAGEM_INDISPONIVEL } from '../a-client/a-client';
import { ExcecaoA, FiltrosA, PendenciaA } from '../a-client/tipos';
import { Usuario } from '../auth/decorators';
import type { UsuarioAutenticado } from '../auth/usuario-autenticado';
import { FiltrosDto } from './filtros.dto';

function filtrosParaA(
  usuario: UsuarioAutenticado,
  { cdContrato, cdRegional }: FiltrosDto,
): FiltrosA {
  if (usuario.papel === 'AUDITOR') {
    if (cdRegional !== undefined) {
      throw new BadRequestException('cdRegional não é aceito para auditor');
    }
    return { cdContrato };
  }
  return { cdContrato, cdRegional };
}

const tokenDe = (authorization: string): string => authorization.split(' ')[1];

function garantirRegional<T extends { cdRegional: string }>(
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

@Controller()
export class ExcecoesController {
  constructor(private readonly a: AClient) {}

  @Get('exceptions')
  async excecoes(
    @Query() filtros: FiltrosDto,
    @Usuario() usuario: UsuarioAutenticado,
    @Headers('authorization') authorization: string,
  ): Promise<ExcecaoA[]> {
    const alvo = filtrosParaA(usuario, filtros);
    return garantirRegional(
      usuario,
      await this.a.listarExcecoes(tokenDe(authorization), alvo),
    );
  }

  @Get('pendencias')
  async pendencias(
    @Query() filtros: FiltrosDto,
    @Usuario() usuario: UsuarioAutenticado,
    @Headers('authorization') authorization: string,
  ): Promise<PendenciaA[]> {
    const alvo = filtrosParaA(usuario, filtros);
    return garantirRegional(
      usuario,
      await this.a.listarPendencias(tokenDe(authorization), alvo),
    );
  }
}
