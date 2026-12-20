import { IsString, Matches, MaxLength } from 'class-validator';

export const PERGUNTA_MIN = 3;
export const PERGUNTA_MAX = 500;

export class PerguntaDto {
  @IsString()
  @MaxLength(2000)
  question!: string;
}

export class ContratoParamDto {
  @Matches(/^[A-Za-z0-9_-]{1,30}$/)
  id!: string;
}
