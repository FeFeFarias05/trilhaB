import {
  BadGatewayException,
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { AClient, MENSAGEM_INDISPONIVEL } from '../a-client/a-client';
import { DecisaoA, FalhaExtracaoA, SugestaoA } from '../a-client/tipos';
import { PrismaService } from '../prisma/prisma.service';
import { Papeis, Usuario } from '../auth/decorators';
import type { UsuarioAutenticado } from '../auth/usuario-autenticado';
import {
  DecidirSugestaoDto,
  IdAnexoDto,
  ListarSugestoesDto,
} from './decidir-sugestao.dto';

const tokenDe = (authorization: string): string => authorization.split(' ')[1];

function daRegional<T extends { cdRegional: string }>(
  usuario: UsuarioAutenticado,
  itens: T[],
): T[] {
  if (
    usuario.papel === 'AUDITOR' &&
    itens.some((i) => i.cdRegional !== usuario.regional)
  ) {
    throw new BadGatewayException(MENSAGEM_INDISPONIVEL);
  }
  return itens;
}

@Controller()
export class SugestoesController {
  constructor(
    private readonly a: AClient,
    private readonly prisma: PrismaService,
  ) {}

  private async emails(ids: (string | null)[]): Promise<Map<string, string>> {
    const usuarios = await this.prisma.usuario.findMany({
      where: { id: { in: [...new Set(ids.filter((i) => i !== null))] } },
      select: { id: true, email: true },
    });
    return new Map(usuarios.map((u) => [u.id, u.email]));
  }

  private async comEmails(sugestoes: SugestaoA[]): Promise<SugestaoA[]> {
    const emails = await this.emails(sugestoes.map((s) => s.decididoPor));
    return sugestoes.map((s) => ({
      ...s,
      decididoPor: s.decididoPor ? (emails.get(s.decididoPor) ?? null) : null,
    }));
  }

  @Get('suggestions')
  @Papeis('AUDITOR', 'GESTOR')
  async listar(
    @Query() { situacao }: ListarSugestoesDto,
    @Usuario() usuario: UsuarioAutenticado,
    @Headers('authorization') authorization: string,
  ): Promise<SugestaoA[]> {
    return this.comEmails(
      daRegional(
        usuario,
        await this.a.listarSugestoes(tokenDe(authorization), situacao),
      ),
    );
  }

  @Get('suggestions/:id/decisions')
  @Papeis('AUDITOR', 'GESTOR')
  async historico(
    @Param('id', ParseIntPipe) id: number,
    @Headers('authorization') authorization: string,
  ): Promise<(Omit<DecisaoA, 'decisor'> & { decisor: string | null })[]> {
    const decisoes = await this.a.historicoSugestao(tokenDe(authorization), id);
    const emails = await this.emails(decisoes.map((d) => d.decisor));
    return decisoes.map((d) => ({
      ...d,
      decisor: emails.get(d.decisor) ?? null,
    }));
  }

  @Post('suggestions/:id/decision')
  @Papeis('AUDITOR')
  async decidir(
    @Param('id', ParseIntPipe) id: number,
    @Body() pedido: DecidirSugestaoDto,
    @Usuario() usuario: UsuarioAutenticado,
    @Headers('authorization') authorization: string,
  ): Promise<SugestaoA> {
    const [decidida] = await this.comEmails(
      daRegional(usuario, [
        await this.a.decidirSugestao(tokenDe(authorization), id, pedido),
      ]),
    );
    return decidida;
  }

  @Get('extraction/failures')
  @Papeis('AUDITOR', 'GESTOR')
  async falhas(
    @Usuario() usuario: UsuarioAutenticado,
    @Headers('authorization') authorization: string,
  ): Promise<FalhaExtracaoA[]> {
    return daRegional(
      usuario,
      await this.a.listarFalhasExtracao(tokenDe(authorization)),
    );
  }

  @Post('extraction/documents/:idAnexo/retry')
  @HttpCode(200)
  @Papeis('AUDITOR')
  tentarDeNovo(
    @Param() { idAnexo }: IdAnexoDto,
    @Headers('authorization') authorization: string,
  ): Promise<{ idAnexo: string; status: string }> {
    return this.a.tentarExtracaoDeNovo(tokenDe(authorization), idAnexo);
  }
}
