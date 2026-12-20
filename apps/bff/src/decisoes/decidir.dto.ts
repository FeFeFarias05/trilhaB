import { IsIn, IsOptional, IsString } from 'class-validator';

export const ACOES = ['APROVAR', 'REJEITAR', 'REABRIR'] as const;
export const STATUS = ['ABERTA', 'APROVADA', 'REJEITADA'] as const;
export const MOTIVOS = [
  'PRECO_NEGOCIADO_FORA_DA_LPU',
  'MEDICAO_CORRIGIDA_EM_CAMPO',
  'ADITIVO_NAO_REGISTRADO',
  'ERRO_DE_CADASTRO_NA_ORIGEM',
  'OUTRO',
] as const;
export const COMENTARIO_MIN = 10;
export const COMENTARIO_MAX = 500;

export class DecidirDto {
  @IsIn(ACOES)
  acao!: (typeof ACOES)[number];

  @IsIn(STATUS)
  statusEsperado!: (typeof STATUS)[number];

  @IsOptional()
  @IsIn(MOTIVOS)
  motivo?: (typeof MOTIVOS)[number];

  @IsOptional()
  @IsString()
  comentario?: string;
}

export function erroDeFormato({
  acao,
  motivo,
  comentario,
}: DecidirDto): string | null {
  const tamanho = comentario?.trim().length ?? 0;
  if (comentario !== undefined && comentario.length > COMENTARIO_MAX) {
    return `comentário deve ter até ${COMENTARIO_MAX} caracteres`;
  }
  if (acao === 'REJEITAR' && motivo === undefined) {
    return 'motivo é obrigatório ao rejeitar';
  }
  if (acao !== 'REJEITAR' && motivo !== undefined) {
    return 'motivo só é aceito ao rejeitar';
  }
  if (acao !== 'APROVAR' && tamanho < COMENTARIO_MIN) {
    return `comentário deve ter de ${COMENTARIO_MIN} a ${COMENTARIO_MAX} caracteres`;
  }
  return null;
}
