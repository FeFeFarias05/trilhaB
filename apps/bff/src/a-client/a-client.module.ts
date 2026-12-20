import { Module } from '@nestjs/common';
import { AClient } from './a-client';

@Module({ providers: [AClient], exports: [AClient] })
export class AClientModule {}
