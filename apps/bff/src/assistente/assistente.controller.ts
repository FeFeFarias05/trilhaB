import {
  BadRequestException,
  Body,
  Controller,
  Headers,
  HttpCode,
  Logger,
  Param,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { AClient } from '../a-client/a-client';
import { Papeis, Usuario } from '../auth/decorators';
import { garantirRegional, tokenDe } from '../auth/escopo';
import type { UsuarioAutenticado } from '../auth/usuario-autenticado';
import { LimitePorUsuarioGuard } from '../ia/limite-por-usuario.guard';
import { transmitir } from '../ia/transmitir';
import { AssistenteService } from './assistente.service';
import { RESPOSTA_INTERROMPIDA } from './pergunta';
import { ContratoParamDto } from '../contratos/contrato-param.dto';
import { PERGUNTA_MAX, PERGUNTA_MIN, PerguntaDto } from './pergunta.dto';

@Controller('contracts/:id')
export class AssistenteController {
  private readonly logger = new Logger(AssistenteController.name);

  constructor(
    private readonly a: AClient,
    private readonly assistente: AssistenteService,
  ) {}

  @Post('ask')
  @HttpCode(200)
  @Papeis('AUDITOR', 'GESTOR')
  @UseGuards(LimitePorUsuarioGuard)
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  async ask(
    @Param() { id }: ContratoParamDto,
    @Body() { question }: PerguntaDto,
    @Usuario() usuario: UsuarioAutenticado,
    @Headers('authorization') authorization: string,
    @Res() res: Response,
  ): Promise<void> {
    const pergunta = question.trim();
    if (pergunta.length < PERGUNTA_MIN || pergunta.length > PERGUNTA_MAX) {
      throw new BadRequestException(
        `a pergunta deve ter de ${PERGUNTA_MIN} a ${PERGUNTA_MAX} caracteres`,
      );
    }
    const inicio = Date.now();
    let resultado: 'ok' | 'erro' | 'cancelada' = 'erro';
    try {
      const contexto = await this.a.contextoContrato(
        tokenDe(authorization),
        id,
      );
      garantirRegional(usuario, [contexto.contrato]);
      resultado = await transmitir(
        res,
        (sinal) => this.assistente.responder(contexto, pergunta, sinal),
        'assistente indisponível',
        RESPOSTA_INTERROMPIDA,
      );
    } finally {
      this.logger.log(
        JSON.stringify({
          evento: 'pergunta_ao_assistente',
          usuario: usuario.sub,
          papel: usuario.papel,
          contrato: id,
          resultado,
          duracaoMs: Date.now() - inicio,
        }),
      );
    }
  }
}
