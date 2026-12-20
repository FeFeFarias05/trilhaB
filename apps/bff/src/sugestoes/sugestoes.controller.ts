import {
  BadRequestException,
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
import { AClient } from '../a-client/a-client';
import { FalhaExtracaoA, SugestaoA } from '../a-client/tipos';
import { PrismaService } from '../prisma/prisma.service';
import { Papeis, Usuario } from '../auth/decorators';
import type { UsuarioAutenticado } from '../auth/usuario-autenticado';
import {
  DecidirSugestaoDto,
  erroDaDecisao,
  IdAnexoDto,
  ListarSugestoesDto,
} from './decidir-sugestao.dto';
import { tokenDe, garantirRegional } from '../auth/escopo';

const DECISORES_DO_SISTEMA = new Set(['sistema', 'seed']);

const nomeDoDecisor = (
  emails: Map<string, string>,
  id: string,
): string | null =>
  emails.get(id) ?? (DECISORES_DO_SISTEMA.has(id) ? id : null);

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
      decididoPor: s.decididoPor ? nomeDoDecisor(emails, s.decididoPor) : null,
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
      garantirRegional(
        usuario,
        await this.a.listarSugestoes(tokenDe(authorization), situacao),
      ),
    );
  }

  @Get('suggestions/:id/decisions')
  @Papeis('AUDITOR', 'GESTOR')
  async historico(
    @Param('id', ParseIntPipe) id: number,
    @Usuario() usuario: UsuarioAutenticado,
    @Headers('authorization') authorization: string,
  ) {
    const [historico] = garantirRegional(usuario, [
      await this.a.historicoSugestao(tokenDe(authorization), id),
    ]);
    const emails = await this.emails(historico.decisoes.map((d) => d.decisor));
    return {
      ...historico,
      decisoes: historico.decisoes.map((d) => ({
        ...d,
        decisor: nomeDoDecisor(emails, d.decisor),
      })),
    };
  }

  @Post('suggestions/:id/decision')
  @Papeis('AUDITOR')
  async decidir(
    @Param('id', ParseIntPipe) id: number,
    @Body() pedido: DecidirSugestaoDto,
    @Usuario() usuario: UsuarioAutenticado,
    @Headers('authorization') authorization: string,
  ): Promise<SugestaoA> {
    const erro = erroDaDecisao(pedido);
    if (erro) throw new BadRequestException(erro);
    const [decidida] = await this.comEmails(
      garantirRegional(usuario, [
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
    return garantirRegional(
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
