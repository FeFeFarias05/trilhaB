import {
  BadGatewayException,
  Controller,
  Get,
  Headers,
  Param,
  ParseIntPipe,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { AClient, MENSAGEM_INDISPONIVEL } from '../a-client/a-client';
import { WorkspaceA } from '../a-client/tipos';
import { Papeis, Usuario } from '../auth/decorators';
import type { UsuarioAutenticado } from '../auth/usuario-autenticado';
import { MINUTA_INTERROMPIDA } from './minuta';
import { MinutaThrottlerGuard } from './minuta-throttler.guard';
import { MinutaService } from './minuta.service';

const tokenDe = (authorization: string): string => authorization.split(' ')[1];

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
  @UseGuards(MinutaThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  async draft(
    @Param('id', ParseIntPipe) id: number,
    @Usuario() usuario: UsuarioAutenticado,
    @Headers('authorization') authorization: string,
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    const workspace = await this.buscar(id, usuario, authorization);
    const controle = new AbortController();
    res.on('close', () => controle.abort());
    try {
      for await (const texto of this.minuta.gerar(workspace, controle.signal)) {
        if (controle.signal.aborted || req.destroyed) break;
        if (!res.headersSent) {
          res.status(200);
          res.setHeader('content-type', 'text/plain; charset=utf-8');
          res.setHeader('cache-control', 'no-store');
          res.setHeader('x-accel-buffering', 'no');
        }
        res.write(texto);
      }
    } catch {
      if (!res.headersSent) {
        res
          .status(502)
          .json({ statusCode: 502, message: 'minuta indisponível' });
        return;
      }
      if (!controle.signal.aborted) res.write(MINUTA_INTERROMPIDA);
    }
    res.end();
  }
}
