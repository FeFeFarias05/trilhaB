import {
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  Post,
} from '@nestjs/common';
import { AClient } from '../a-client/a-client';
import { ExtractionFailureA } from '../a-client/types';
import type { AuthenticatedUser } from '../auth/authenticated-user';
import { CurrentUser, Roles } from '../auth/decorators';
import { ensureRegion, tokenOf } from '../auth/scope';
import { AttachmentIdParamDto } from './attachment-id-param.dto';

@Controller('extraction')
export class ExtractionController {
  constructor(private readonly a: AClient) {}

  @Get('failures')
  @Roles('AUDITOR', 'MANAGER')
  async failures(
    @CurrentUser() user: AuthenticatedUser,
    @Headers('authorization') authorization: string,
  ): Promise<ExtractionFailureA[]> {
    return ensureRegion(
      user,
      await this.a.listExtractionFailures(tokenOf(authorization)),
    );
  }

  @Post('documents/:attachmentId/retry')
  @HttpCode(200)
  @Roles('AUDITOR')
  retry(
    @Param() { attachmentId }: AttachmentIdParamDto,
    @Headers('authorization') authorization: string,
  ): Promise<{ attachmentId: string; status: string }> {
    return this.a.retryExtraction(tokenOf(authorization), attachmentId);
  }
}
