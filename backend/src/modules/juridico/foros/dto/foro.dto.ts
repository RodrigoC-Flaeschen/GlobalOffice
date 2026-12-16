import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { PaginationDto } from 'src/common/dto/pagination.dto';
import { GRUPOS_FORO } from '../foro.entity';
import type { GrupoForo } from '../foro.entity';

/** Texto vazio vira null (campo apagado na tela). */
const vazioParaNull = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && value.trim() === '' ? null : value,
  );
const opcional = () => ValidateIf((_o, v) => v !== null && v !== undefined);

export class CreateForoDto {
  @ApiProperty({ description: 'Nome do foro, vara ou tribunal' })
  @IsString()
  @IsNotEmpty({ message: 'Informe a descrição do foro.' })
  @MaxLength(200)
  descricao: string;

  @ApiPropertyOptional()
  @vazioParaNull()
  @opcional()
  @IsString()
  @MaxLength(20)
  sigla?: string | null;

  @ApiPropertyOptional({ enum: GRUPOS_FORO })
  @vazioParaNull()
  @opcional()
  @IsIn(GRUPOS_FORO, { message: 'Grupo inválido.' })
  grupo?: GrupoForo | null;

  @ApiPropertyOptional({ minimum: 1, maximum: 3 })
  @opcional()
  @IsInt()
  @Min(1)
  @Max(3)
  grau?: number | null;

  @ApiPropertyOptional()
  @vazioParaNull()
  @opcional()
  @IsString()
  @MaxLength(100)
  orgao?: string | null;

  @ApiPropertyOptional()
  @vazioParaNull()
  @opcional()
  @IsString()
  @MaxLength(100)
  comarca?: string | null;

  @ApiPropertyOptional()
  @vazioParaNull()
  @opcional()
  @IsString()
  @MaxLength(10)
  numero?: string | null;

  @ApiPropertyOptional({ example: 'SP' })
  @vazioParaNull()
  @opcional()
  @IsString()
  @Length(2, 2)
  @Matches(/^[A-Z]{2}$/, { message: 'UF inválida.' })
  uf?: string | null;

  @ApiPropertyOptional()
  @vazioParaNull()
  @opcional()
  @IsString()
  @MaxLength(100)
  regiao?: string | null;

  @ApiPropertyOptional()
  @vazioParaNull()
  @opcional()
  @IsString()
  @MaxLength(1000)
  site?: string | null;

  @ApiPropertyOptional({
    description: 'Parâmetro usado pelos robôs de captura',
  })
  @vazioParaNull()
  @opcional()
  @IsString()
  @MaxLength(100)
  apiParametro?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  atualizaRobo?: boolean;
}

export class UpdateForoDto extends PartialType(CreateForoDto) {}

export const SITUACOES_FORO = ['todos', 'sem-api', 'sem-uso'] as const;

/** Colunas da lista que podem ordenar (o nome é o do campo no registro). */
export const ORDENS_FORO = [
  'descricao',
  'grau',
  'sigla',
  'comarca',
  'numero',
  'uf',
  'regiao',
  'grupo',
  'id',
] as const;

export class ListarForosDto extends PaginationDto {
  @ApiPropertyOptional({ description: 'Procura na descrição, sigla e comarca' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  busca?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Matches(/^[A-Z]{2}$/)
  uf?: string;

  @ApiPropertyOptional({ enum: GRUPOS_FORO })
  @IsOptional()
  @IsIn(GRUPOS_FORO)
  grupo?: GrupoForo;

  @ApiPropertyOptional({
    enum: SITUACOES_FORO,
    description:
      'sem-api = sem o parâmetro dos robôs; sem-uso = nenhum processo ativo usa o foro',
  })
  @IsOptional()
  @IsIn(SITUACOES_FORO)
  situacao?: (typeof SITUACOES_FORO)[number];

  @ApiPropertyOptional({ enum: ORDENS_FORO, default: 'descricao' })
  @IsOptional()
  @IsIn(ORDENS_FORO)
  ordem?: (typeof ORDENS_FORO)[number];

  @ApiPropertyOptional({ enum: ['asc', 'desc'], default: 'asc' })
  @IsOptional()
  @IsIn(['asc', 'desc'])
  direcao?: 'asc' | 'desc';
}
