import { Module } from '@nestjs/common';
import { AClientModule } from '../a-client/a-client.module';
import { SuggestionsController } from './suggestions.controller';

@Module({
  imports: [AClientModule],
  controllers: [SuggestionsController],
})
export class SuggestionsModule {}
