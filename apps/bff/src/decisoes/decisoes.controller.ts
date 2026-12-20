import {
  BadGatewayException,
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  Param,
  ParseIntPipe,
  Post,
} from '@nestjs/common';
import { AClient, MENSAGEM_INDISPONIVEL } from '../a-client/a-client';
import { Papeis, Usuario } from '../auth/decorators';
import type { UsuarioAutenticado } from '../auth/usuario-autenticado';
import { DecidirDto, erroDeFormato } from './decidir.dto';

const tokenDe = (authorization: string): string => authorization.split(' ')[1];

function garantirRegional<T extends { cdRegional: string }>(
  usuario: UsuarioAutenticado,
  item: T,
): T {
  if (usuario.papel === 'AUDITOR' && item.cdRegional !== usuario.regional) {
    throw new BadGatewayException(MENSAGEM_INDISPONIVEL);
  }
  return item;
}

@Controller('exceptions/:id/decisions')
export class DecisoesController {
  constructor(private readonly a: AClient) {}

  @Post()
  @Papeis('AUDITOR')
  async decidir(
    @Param('id', ParseIntPipe) id: number,
    @Body() pedido: DecidirDto,
    @Usuario() usuario: UsuarioAutenticado,
    @Headers('authorization') authorization: string,
  ) {
    const erro = erroDeFormato(pedido);
    if (erro) {
      throw new BadRequestException(erro);
    }
    return garantirRegional(
      usuario,
      await this.a.decidir(tokenDe(authorization), id, pedido),
    );
  }

  @Get()
  @Papeis('AUDITOR', 'GESTOR')
  async historico(
    @Param('id', ParseIntPipe) id: number,
    @Usuario() usuario: UsuarioAutenticado,
    @Headers('authorization') authorization: string,
  ) {
    return garantirRegional(
      usuario,
      await this.a.historico(tokenDe(authorization), id),
    );
  }
}
