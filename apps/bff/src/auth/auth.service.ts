import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { compare, hashSync } from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';

const HASH_FALSO = hashSync(randomUUID(), 10);

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async login(email: string, senha: string): Promise<{ accessToken: string }> {
    const usuario = await this.prisma.usuario.findUnique({ where: { email } });
    const senhaConfere = await compare(senha, usuario?.senhaHash ?? HASH_FALSO);
    if (!usuario || !senhaConfere) {
      throw new UnauthorizedException('credenciais inválidas');
    }
    const accessToken = await this.jwt.signAsync({
      sub: usuario.id,
      papel: usuario.papel,
      ...(usuario.regional ? { regional: usuario.regional } : {}),
    });
    return { accessToken };
  }
}
