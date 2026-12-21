import { Matches } from 'class-validator';

export class ContractParamDto {
  @Matches(/^[A-Za-z0-9_-]{1,30}$/)
  id!: string;
}
