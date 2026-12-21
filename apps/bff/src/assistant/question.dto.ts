import { IsString, MaxLength } from 'class-validator';

export const QUESTION_MIN = 3;
export const QUESTION_MAX = 500;

export class QuestionDto {
  @IsString()
  @MaxLength(2000)
  question!: string;
}
