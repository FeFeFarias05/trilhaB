import { Module } from '@nestjs/common';
import { AClientModule } from '../a-client/a-client.module';
import { AssistantController } from './assistant.controller';
import { AssistantService } from './assistant.service';

@Module({
  imports: [AClientModule],
  controllers: [AssistantController],
  providers: [AssistantService],
})
export class AssistantModule {}
