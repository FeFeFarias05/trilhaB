import {
  BadRequestException,
  Controller,
  Get,
  Headers,
  Query,
} from '@nestjs/common';
import { AClient } from '../a-client/a-client';
import { ExcecaoA, FiltrosA, PendenciaA } from '../a-client/tipos';
import { Usuario } from '../auth/decorators';
import type { UsuarioAutenticado } from '../auth/usuario-autenticado';
import { FiltrosDto } from './filtros.dto';
import { tokenDe, garantirRegional } from '../auth/escopo';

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
