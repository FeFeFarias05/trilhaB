import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { compare, hashSync } from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';

const FAKE_HASH = hashSync(randomUUID(), 10);

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async login(
    email: string,
    password: string,
  ): Promise<{ accessToken: string }> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    const passwordMatches = await compare(
      password,
      user?.passwordHash ?? FAKE_HASH,
    );
    if (!user || !passwordMatches) {
      throw new UnauthorizedException('credenciais inválidas');
    }
    const accessToken = await this.jwt.signAsync({
      sub: user.id,
      role: user.role,
      ...(user.region ? { region: user.region } : {}),
    });
    return { accessToken };
  }
}
