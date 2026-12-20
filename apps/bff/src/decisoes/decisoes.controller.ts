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
import { DecisaoA } from '../a-client/tipos';
import { PrismaService } from '../prisma/prisma.service';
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
  constructor(
    private readonly a: AClient,
    private readonly prisma: PrismaService,
  ) {}

  private async comEmails(decisoes: DecisaoA[]) {
    const usuarios = await this.prisma.usuario.findMany({
      where: { id: { in: [...new Set(decisoes.map((d) => d.decisor))] } },
      select: { id: true, email: true },
    });
    const emails = new Map(usuarios.map((u) => [u.id, u.email]));
    return decisoes.map((d) => ({
      ...d,
      decisor: emails.get(d.decisor) ?? null,
    }));
  }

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
    const resultado = garantirRegional(
      usuario,
      await this.a.decidir(tokenDe(authorization), id, pedido),
    );
    const [decisao] = await this.comEmails([resultado.decisao]);
    return { ...resultado, decisao };
  }

  @Get()
  @Papeis('AUDITOR', 'GESTOR')
  async historico(
    @Param('id', ParseIntPipe) id: number,
    @Usuario() usuario: UsuarioAutenticado,
    @Headers('authorization') authorization: string,
  ) {
    const historico = garantirRegional(
      usuario,
      await this.a.historico(tokenDe(authorization), id),
    );
    return { ...historico, decisoes: await this.comEmails(historico.decisoes) };
  }
}
