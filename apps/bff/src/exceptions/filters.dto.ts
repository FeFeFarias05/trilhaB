import { IsOptional, IsString, Matches } from 'class-validator';

export const CODE_PATTERN = /^[A-Za-z0-9_-]{1,30}$/;

export class FiltersDto {
  @IsOptional()
  @IsString()
  @Matches(CODE_PATTERN)
  contractCode?: string;

  @IsOptional()
  @IsString()
  @Matches(CODE_PATTERN)
  regionCode?: string;
}
