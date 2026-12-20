import {
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

export const MOTIVOS_REJEICAO_SUGESTAO = [
  'DATA_ERRADA',
  'TIPO_ERRADO',
  'NAO_E_EVENTO',
  'TRECHO_NAO_SUSTENTA',
  'OUTRO',
] as const;

export class DecidirSugestaoDto {
  @IsIn(['APROVAR', 'REJEITAR', 'REABRIR'])
  acao!: 'APROVAR' | 'REJEITAR' | 'REABRIR';

  @IsOptional()
  @IsIn(MOTIVOS_REJEICAO_SUGESTAO)
  motivo?: (typeof MOTIVOS_REJEICAO_SUGESTAO)[number];

  @IsOptional()
  @IsString()
  @MaxLength(500)
  comentario?: string;
}

export class IdAnexoDto {
  @Matches(/^[A-Za-z0-9-]{1,60}$/)
  idAnexo!: string;
}

export class ListarSugestoesDto {
  @IsOptional()
  @IsIn(['PENDENTE', 'DECIDIDA'])
  situacao?: 'PENDENTE' | 'DECIDIDA';
}

export function erroDaDecisao({
  acao,
  motivo,
  comentario,
}: DecidirSugestaoDto): string | null {
  const tamanho = comentario?.trim().length ?? 0;
  if (acao === 'REJEITAR' && motivo === undefined) {
    return 'rejeitar exige motivo';
  }
  if (acao !== 'REJEITAR' && motivo !== undefined) {
    return 'motivo só é aceito ao rejeitar';
  }
  if (acao === 'REABRIR' && (tamanho < 10 || tamanho > 500)) {
    return 'reabrir exige justificativa de 10 a 500 caracteres';
  }
  return null;
}
