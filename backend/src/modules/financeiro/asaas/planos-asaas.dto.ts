import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

/** Módulos do Global Office que podem ser cobrados pela ASAAS. */
export const MODULOS_PLANO = [
  'juridico',
  'financeiro',
  'administrativo',
  'crm',
] as const;
export const MODALIDADES_PLANO = [
  'mensal',
  'trimestral',
  'semestral',
  'anual',
] as const;

export class PlanoAsaasDto {
  @IsIn(MODULOS_PLANO)
  modulo: string;

  @IsIn(MODALIDADES_PLANO)
  modalidade: string;

  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsInt()
  @Min(1)
  servicoId?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  descricaoComercial?: string | null;

  @IsOptional()
  @IsBoolean()
  ativo?: boolean;
}
