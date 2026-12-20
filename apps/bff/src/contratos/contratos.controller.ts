import { Controller, Get, Headers, Param } from '@nestjs/common';
import { AClient } from '../a-client/a-client';
import { Papeis, Usuario } from '../auth/decorators';
import { garantirRegional, tokenDe } from '../auth/escopo';
import type { UsuarioAutenticado } from '../auth/usuario-autenticado';
import { ContratoParamDto } from '../assistente/pergunta.dto';
import { linhaDoTempoDe } from './linha-do-tempo';

@Controller('contracts/:id')
export class ContratosController {
  constructor(private readonly a: AClient) {}

  @Get('timeline')
  @Papeis('AUDITOR', 'GESTOR')
  async timeline(
    @Param() { id }: ContratoParamDto,
    @Usuario() usuario: UsuarioAutenticado,
    @Headers('authorization') authorization: string,
  ) {
    const contexto = await this.a.contextoContrato(tokenDe(authorization), id);
    garantirRegional(usuario, [contexto.contrato]);
    return linhaDoTempoDe(contexto);
  }
}
