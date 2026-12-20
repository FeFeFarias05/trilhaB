import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { compare } from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService } from './auth.service';

jest.mock('bcryptjs', () => ({
  ...jest.requireActual<typeof import('bcryptjs')>('bcryptjs'),
  compare: jest.fn().mockResolvedValue(false),
}));

describe('AuthService', () => {
  it('compara com o hash falso quando o e-mail não existe', async () => {
    const prisma = {
      usuario: { findUnique: jest.fn().mockResolvedValue(null) },
    } as unknown as PrismaService;
    const service = new AuthService(prisma, {} as JwtService);
    await expect(
      service.login('x@trilha.test', 'senha'),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(compare).toHaveBeenCalledTimes(1);
    expect(compare).toHaveBeenCalledWith(
      'senha',
      expect.stringMatching(/^\$2[aby]\$10\$/),
    );
  });
});
