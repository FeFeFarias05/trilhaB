import { Module } from '@nestjs/common';
import { AClientModule } from '../a-client/a-client.module';
import { ContratosController } from './contratos.controller';

@Module({
  imports: [AClientModule],
  controllers: [ContratosController],
})
export class ContratosModule {}
