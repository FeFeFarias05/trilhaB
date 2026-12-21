import { Module } from '@nestjs/common';
import { AClientModule } from '../a-client/a-client.module';
import { DecisionsController } from './decisions.controller';

@Module({
  imports: [AClientModule],
  controllers: [DecisionsController],
})
export class DecisionsModule {}
