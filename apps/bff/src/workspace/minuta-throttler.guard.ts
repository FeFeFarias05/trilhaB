import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { UsuarioAutenticado } from '../auth/usuario-autenticado';

@Injectable()
export class MinutaThrottlerGuard extends ThrottlerGuard {
  protected getTracker(req: Record<string, unknown>): Promise<string> {
    const usuario = req.usuario as UsuarioAutenticado | undefined;
    return Promise.resolve(`minuta:${usuario?.sub ?? String(req.ip)}`);
  }
}
