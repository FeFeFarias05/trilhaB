import { Module } from '@nestjs/common';
import { AClientModule } from '../a-client/a-client.module';
import { ContractsController } from './contracts.controller';

@Module({
  imports: [AClientModule],
  controllers: [ContractsController],
})
export class ContractsModule {}
