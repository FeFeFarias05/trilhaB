import {
  BadGatewayException,
  Controller,
  Get,
  Headers,
  Param,
  ParseIntPipe,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { AClient, MENSAGEM_INDISPONIVEL } from '../a-client/a-client';
import { WorkspaceA } from '../a-client/tipos';
import { Papeis, Usuario } from '../auth/decorators';
import type { UsuarioAutenticado } from '../auth/usuario-autenticado';
import { MINUTA_INTERROMPIDA } from './minuta';
import { LimitePorUsuarioGuard } from '../ia/limite-por-usuario.guard';
import { MinutaService } from './minuta.service';
import { transmitir } from '../ia/transmitir';
import { tokenDe } from '../auth/escopo';

@Controller('exceptions/:id')
@Papeis('AUDITOR', 'GESTOR')
export class WorkspaceController {
  constructor(
    private readonly a: AClient,
    private readonly minuta: MinutaService,
  ) {}

  private async buscar(
    id: number,
    usuario: UsuarioAutenticado,
    authorization: string,
  ): Promise<WorkspaceA> {
    const workspace = await this.a.workspace(tokenDe(authorization), id);
    if (
      usuario.papel === 'AUDITOR' &&
      workspace.excecao.cdRegional !== usuario.regional
    ) {
      throw new BadGatewayException(MENSAGEM_INDISPONIVEL);
    }
    return workspace;
  }

  @Get('workspace')
  workspace(
    @Param('id', ParseIntPipe) id: number,
    @Usuario() usuario: UsuarioAutenticado,
    @Headers('authorization') authorization: string,
  ): Promise<WorkspaceA> {
    return this.buscar(id, usuario, authorization);
  }

  @Get('draft')
  @UseGuards(LimitePorUsuarioGuard)
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  async draft(
    @Param('id', ParseIntPipe) id: number,
    @Usuario() usuario: UsuarioAutenticado,
    @Headers('authorization') authorization: string,
    @Res() res: Response,
  ): Promise<void> {
    const workspace = await this.buscar(id, usuario, authorization);
    await transmitir(
      res,
      (sinal) => this.minuta.gerar(workspace, sinal),
      'minuta indisponível',
      MINUTA_INTERROMPIDA,
    );
  }
}
