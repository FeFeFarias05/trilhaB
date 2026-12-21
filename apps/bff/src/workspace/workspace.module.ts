import { Module } from '@nestjs/common';
import { AClientModule } from '../a-client/a-client.module';
import { DraftService } from './draft.service';
import { WorkspaceController } from './workspace.controller';

@Module({
  imports: [AClientModule],
  controllers: [WorkspaceController],
  providers: [DraftService],
})
export class WorkspaceModule {}
