import { Matches } from 'class-validator';

export class ContratoParamDto {
  @Matches(/^[A-Za-z0-9_-]{1,30}$/)
  id!: string;
}
