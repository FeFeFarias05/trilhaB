import { Module } from '@nestjs/common';
import { AClientModule } from '../a-client/a-client.module';
import { ExtractionController } from './extraction.controller';

@Module({
  imports: [AClientModule],
  controllers: [ExtractionController],
})
export class ExtractionModule {}
