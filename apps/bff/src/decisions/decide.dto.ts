import { IsIn, IsOptional, IsString } from 'class-validator';

export const ACTIONS = ['APPROVE', 'REJECT', 'REOPEN'] as const;
export const STATUS = ['OPEN', 'APPROVED', 'REJECTED'] as const;
export const REASONS = [
  'PRICE_NEGOTIATED_OUTSIDE_LPU',
  'MEASUREMENT_CORRECTED_IN_FIELD',
  'ADDENDUM_NOT_RECORDED',
  'SOURCE_RECORD_ERROR',
  'OTHER',
] as const;
export const COMMENT_MIN = 10;
export const COMMENT_MAX = 500;

export class DecideDto {
  @IsIn(ACTIONS)
  action!: (typeof ACTIONS)[number];

  @IsIn(STATUS)
  expectedStatus!: (typeof STATUS)[number];

  @IsOptional()
  @IsIn(REASONS)
  reason?: (typeof REASONS)[number];

  @IsOptional()
  @IsString()
  comment?: string;
}

export function formatError({
  action,
  reason,
  comment,
}: DecideDto): string | null {
  const size = comment?.trim().length ?? 0;
  if (comment !== undefined && comment.length > COMMENT_MAX) {
    return `comentário deve ter até ${COMMENT_MAX} caracteres`;
  }
  if (action === 'REJECT' && reason === undefined) {
    return 'motivo é obrigatório ao rejeitar';
  }
  if (action !== 'REJECT' && reason !== undefined) {
    return 'motivo só é aceito ao rejeitar';
  }
  if (action !== 'APPROVE' && size < COMMENT_MIN) {
    return `comentário deve ter de ${COMMENT_MIN} a ${COMMENT_MAX} caracteres`;
  }
  return null;
}
