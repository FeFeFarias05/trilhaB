import { IsString, MaxLength } from 'class-validator';

export const PERGUNTA_MIN = 3;
export const PERGUNTA_MAX = 500;

export class PerguntaDto {
  @IsString()
  @MaxLength(2000)
  question!: string;
}
