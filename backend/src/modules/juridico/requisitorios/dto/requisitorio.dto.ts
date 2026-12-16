import {
  ApiProperty,
  ApiPropertyOptional,
  OmitType,
  PartialType,
} from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
} from 'class-validator';
import { PaginationDto } from 'src/common/dto/pagination.dto';
import { data, idRef, opcional, texto, valor } from '../../dto-comum';
import {
  filtroData,
  filtroId,
} from '../../financeiro/dto/financeiro-processo.dto';
import {
  GRUPOS,
  SITUACOES_REQUISITORIO,
  TIPOS_REQUISITORIO,
  type GrupoRequisitorio,
  type SituacaoRequisitorio,
  type TipoRequisitorio,
} from '../regras';

const uuid = () => (alvo: object, chave: string) => {
  ApiPropertyOptional()(alvo, chave);
  opcional()(alvo, chave);
  IsUUID('all', { message: 'Executor inválido.' })(alvo, chave);
};

export class RequisitorioDto {
  @ApiProperty()
  @IsInt({ message: 'Escolha o processo.' })
  @Min(1)
  processoId: number;

  @ApiProperty({ enum: TIPOS_REQUISITORIO })
  @IsIn(TIPOS_REQUISITORIO, { message: 'Escolha o tipo.' })
  tipo: TipoRequisitorio;

  @ApiPropertyOptional({ enum: SITUACOES_REQUISITORIO })
  @IsOptional()
  @IsIn(SITUACOES_REQUISITORIO, { message: 'Situação inválida.' })
  situacao?: SituacaoRequisitorio;

  @data() dataSituacao?: string | null;
  @data() dataExpedicao?: string | null;
  @idRef() clienteId?: number | null;
  @texto(60) numeroRequisicao?: string | null;
  @valor() valor?: number | null;
  @uuid() executorId?: string | null;
  @texto(20000) observacao?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() indicio?: boolean;
}

export class UpdateRequisitorioDto extends PartialType(
  OmitType(RequisitorioDto, ['processoId'] as const),
) {}

export class BaixaDto {
  @ApiProperty({ example: '2026-12-16' })
  @IsDateString({ strict: true }, { message: 'Informe a data da baixa.' })
  data: string;

  @valor() valorLevantado?: number | null;
  @texto(1000) observacao?: string | null;
}

export class BaixaEmLoteDto extends OmitType(BaixaDto, [
  'valorLevantado',
] as const) {
  @ApiProperty({ type: [Number] })
  @IsArray()
  @ArrayMinSize(1, { message: 'Marque ao menos um requisitório.' })
  @ArrayMaxSize(500)
  @IsInt({ each: true })
  ids: number[];
}

export const ORDENS_REQUISITORIO = [
  'pasta',
  'cliente',
  'tipo',
  'situacao',
  'dataSituacao',
  'valor',
  'executor',
  'id',
] as const;

export class ListarRequisitoriosDto extends PaginationDto {
  @ApiPropertyOptional({ enum: GRUPOS })
  @IsOptional()
  @IsIn(GRUPOS)
  grupo?: GrupoRequisitorio;

  @ApiPropertyOptional({ enum: TIPOS_REQUISITORIO })
  @IsOptional()
  @IsIn(TIPOS_REQUISITORIO)
  tipo?: TipoRequisitorio;

  @ApiPropertyOptional({ enum: SITUACOES_REQUISITORIO })
  @IsOptional()
  @IsIn(SITUACOES_REQUISITORIO)
  situacao?: SituacaoRequisitorio;

  @filtroData('Situação desde') desde?: string;
  @filtroData('Situação até') ate?: string;
  @filtroId() processoId?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  executorId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  busca?: string;

  @ApiPropertyOptional({ enum: ORDENS_REQUISITORIO })
  @IsOptional()
  @IsIn(ORDENS_REQUISITORIO)
  ordem?: (typeof ORDENS_REQUISITORIO)[number];

  @ApiPropertyOptional({ enum: ['asc', 'desc'] })
  @IsOptional()
  @IsIn(['asc', 'desc'])
  direcao?: 'asc' | 'desc';
}

/** Os contadores usam os mesmos filtros, menos o grupo e a paginação. */
export class TotaisRequisitoriosDto extends OmitType(ListarRequisitoriosDto, [
  'grupo',
  'page',
  'limit',
  'ordem',
  'direcao',
] as const) {}
