import { Module } from '@nestjs/common';
import { AClientModule } from '../a-client/a-client.module';
import { ExceptionsController } from './exceptions.controller';

@Module({
  imports: [AClientModule],
  controllers: [ExceptionsController],
})
export class ExceptionsModule {}
