import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export const SUGGESTION_REJECTION_REASONS = [
  'WRONG_DATE',
  'WRONG_TYPE',
  'NOT_AN_EVENT',
  'EXCERPT_DOES_NOT_SUPPORT',
  'OTHER',
] as const;

export class DecideSuggestionDto {
  @IsIn(['APPROVE', 'REJECT', 'REOPEN'])
  action!: 'APPROVE' | 'REJECT' | 'REOPEN';

  @IsOptional()
  @IsIn(SUGGESTION_REJECTION_REASONS)
  reason?: (typeof SUGGESTION_REJECTION_REASONS)[number];

  @IsOptional()
  @IsString()
  @MaxLength(500)
  comment?: string;
}

export class ListSuggestionsDto {
  @IsOptional()
  @IsIn(['PENDING', 'DECIDED'])
  state?: 'PENDING' | 'DECIDED';
}

export function decisionError({
  action,
  reason,
  comment,
}: DecideSuggestionDto): string | null {
  const size = comment?.trim().length ?? 0;
  if (action === 'REJECT' && reason === undefined) {
    return 'rejeitar exige motivo';
  }
  if (action !== 'REJECT' && reason !== undefined) {
    return 'motivo só é aceito ao rejeitar';
  }
  if (action === 'REOPEN' && (size < 10 || size > 500)) {
    return 'reabrir exige justificativa de 10 a 500 caracteres';
  }
  return null;
}
