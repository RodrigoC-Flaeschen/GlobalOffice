import {
  ApiProperty,
  ApiPropertyOptional,
  OmitType,
  PartialType,
} from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { PaginationDto } from 'src/common/dto/pagination.dto';
import { data, horario, idRef, opcional, texto } from '../../dto-comum';
import { CORES_PRAZO } from '../prazo.entity';
import type { CorPrazo } from '../prazo.entity';

/** Quem avisar por e-mail ao gravar. */
export class AvisoPrazoDto {
  @ApiPropertyOptional() @IsOptional() @IsBoolean() advogados?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() gestor?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() executor?: boolean;
  @texto(200) email?: string | null;
}

export class PrazoDto {
  @ApiProperty() @IsInt() @Min(1) processoId: number;

  @data() dataInicial?: string | null;

  @ApiPropertyOptional({ description: 'Dias úteis contados da data inicial' })
  @opcional()
  @IsInt()
  @Min(0)
  @Max(999)
  dias?: number | null;

  @ApiPropertyOptional({
    description:
      'Sem prazo fatal, o sistema calcula pela data inicial e os dias',
  })
  @data()
  prazoFatal?: string | null;

  @horario() horarioFatal?: string | null;
  @data() prazoDesejado?: string | null;
  @horario() horarioDesejado?: string | null;

  @ApiPropertyOptional()
  @opcional()
  @IsUUID()
  executorId?: string | null;

  @idRef() compromissoId?: number | null;

  @ApiPropertyOptional({ enum: CORES_PRAZO })
  @opcional()
  @IsIn(CORES_PRAZO)
  cor?: CorPrazo | null;

  @texto(20000) detalhamento?: string | null;

  @ApiPropertyOptional({ description: 'Publicação que originou o prazo' })
  @idRef()
  publicacaoId?: number | null;

  @ApiPropertyOptional({ type: AvisoPrazoDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => AvisoPrazoDto)
  avisar?: AvisoPrazoDto;
}

export class UpdatePrazoDto extends PartialType(
  OmitType(PrazoDto, ['processoId'] as const),
) {}

export class CumprimentoDto {
  @ApiProperty() @IsBoolean() cumprido: boolean;
  @data() data?: string | null;
  @texto(5000) observacao?: string | null;
}

export class CalcularPrazoDto {
  @ApiProperty({ example: '2026-12-16' })
  @IsDateString({ strict: true }, { message: 'Data inválida.' })
  dataInicial: string;

  @ApiProperty() @Type(() => Number) @IsInt() @Min(0) @Max(999) dias: number;
}

export const SITUACOES_PRAZO = [
  'abertos',
  'atrasados',
  'em-dia',
  'cumpridos',
  'todos',
] as const;
export const ORDENS_PRAZO = [
  'prazoFatal',
  'prazoDesejado',
  'pasta',
  'executor',
  'compromisso',
  'id',
] as const;

export class ListarPrazosDto extends PaginationDto {
  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  processoId?: number;

  @ApiPropertyOptional({ description: 'Prazo fatal a partir de' })
  @IsOptional()
  @IsDateString({ strict: true })
  de?: string;

  @ApiPropertyOptional({ description: 'Prazo fatal até' })
  @IsOptional()
  @IsDateString({ strict: true })
  ate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Matches(/^[A-Z]{2}$/)
  uf?: string;

  @ApiPropertyOptional() @IsOptional() @IsUUID() executorId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  compromissoId?: number;

  @ApiPropertyOptional({ enum: SITUACOES_PRAZO, default: 'abertos' })
  @IsOptional()
  @IsIn(SITUACOES_PRAZO)
  situacao?: (typeof SITUACOES_PRAZO)[number];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  busca?: string;

  @ApiPropertyOptional({ enum: ORDENS_PRAZO })
  @IsOptional()
  @IsIn(ORDENS_PRAZO)
  ordem?: (typeof ORDENS_PRAZO)[number];

  @ApiPropertyOptional({ enum: ['asc', 'desc'] })
  @IsOptional()
  @IsIn(['asc', 'desc'])
  direcao?: 'asc' | 'desc';
}

export class AgendaPrazosDto {
  @ApiProperty() @IsDateString({ strict: true }) de: string;
  @ApiProperty() @IsDateString({ strict: true }) ate: string;
}

/** Aviso reenviado depois (botão "Enviar aviso por e-mail"). */
export class ReenviarAvisoPrazoDto extends AvisoPrazoDto {}
