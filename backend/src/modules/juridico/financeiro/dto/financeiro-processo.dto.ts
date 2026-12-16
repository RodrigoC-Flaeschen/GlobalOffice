import {
  ApiProperty,
  ApiPropertyOptional,
  OmitType,
  PartialType,
} from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { PaginationDto } from 'src/common/dto/pagination.dto';
import {
  data,
  idRef,
  opcional,
  texto,
  valor,
  vazioParaNull,
} from '../../dto-comum';

export const filtroData =
  (descricao: string) => (alvo: object, chave: string) => {
    ApiPropertyOptional({ description: descricao })(alvo, chave);
    IsOptional()(alvo, chave);
    IsDateString({ strict: true })(alvo, chave);
  };
export const filtroId = () => (alvo: object, chave: string) => {
  ApiPropertyOptional()(alvo, chave);
  IsOptional()(alvo, chave);
  Type(() => Number)(alvo, chave);
  IsInt()(alvo, chave);
  Min(1)(alvo, chave);
};

// ─── Lançamentos (Financeiro jurídico) ────────────────────────────────────────

export class LancamentoDto {
  @ApiProperty() @IsInt() @Min(1) processoId: number;

  @ApiProperty({ enum: ['D', 'C'], description: 'D = débito, C = crédito' })
  @IsIn(['D', 'C'], { message: 'Escolha débito ou crédito.' })
  tipo: 'D' | 'C';

  @ApiProperty({ example: '2026-12-16' })
  @IsDateString({ strict: true }, { message: 'Informe a data prevista.' })
  dataPrevista: string;

  @ApiProperty({ example: 150.5 })
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'Informe o valor previsto.' })
  @Min(0)
  @Max(9_999_999_999_999)
  valorPrevisto: number;

  @idRef() tipoMovimentoId?: number | null;
  @texto(20000) observacoes?: string | null;
  @data() dataRealizado?: string | null;
  @valor() valorRealizado?: number | null;
  @data() dataAutorizacao?: string | null;

  @ApiPropertyOptional({ description: 'Usuário que autorizou' })
  @opcional()
  @IsUUID()
  autorizadoPor?: string | null;
}

export class UpdateLancamentoDto extends PartialType(
  OmitType(LancamentoDto, ['processoId'] as const),
) {}

export class ListarLancamentosDto {
  @ApiProperty() @Type(() => Number) @IsInt() @Min(1) processoId: number;
}

// ─── Acordos ──────────────────────────────────────────────────────────────────

export class ParcelamentoDto {
  @ApiProperty({ example: 10 }) @IsInt() @Min(1) @Max(360) qtd: number;

  @ApiProperty({ example: 500 })
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'Valor da parcela inválido.' })
  @Min(0.01)
  @Max(9_999_999_999_999)
  valor: number;

  @ApiProperty({ example: '2027-01-10' })
  @IsDateString({ strict: true }, { message: 'Informe o 1º vencimento.' })
  primeiroVencimento: string;
}

export class AcordoDto {
  /** Sem processo, o acordo é extrajudicial e precisa do devedor. */
  @idRef() processoId?: number | null;
  @idRef() devedorId?: number | null;

  @ApiProperty({ example: '2026-12-16' })
  @IsDateString({ strict: true }, { message: 'Informe a data do registro.' })
  dataRegistro: string;

  @valor() valorInicial?: number | null;
  @valor() valorLimite?: number | null;
  @idRef() faseId?: number | null;
  @idRef() situacaoId?: number | null;
  @texto(20000) observacoes?: string | null;

  @data() dataHomologacao?: string | null;
  @valor() valorHomologado?: number | null;
  @valor() valorIndenizacao?: number | null;
  @valor() valorSucumbencia?: number | null;

  @idRef() servicoId?: number | null;
  @idRef() formaPagamentoId?: number | null;
  @idRef() modeloBoletoId?: number | null;
  @idRef() escritorioId?: number | null;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() enviaEmail?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() enviaWhatsapp?: boolean;
  @data() entradaData?: string | null;
  @valor() entradaValor?: number | null;

  @ApiPropertyOptional({
    type: [ParcelamentoDto],
    description: 'Até 3 parcelamentos',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(3)
  @ValidateNested({ each: true })
  @Type(() => ParcelamentoDto)
  parcelamentos?: ParcelamentoDto[];
}

export class UpdateAcordoDto extends PartialType(
  OmitType(AcordoDto, ['processoId'] as const),
) {}

export const ORDENS_ACORDO = [
  'pasta',
  'devedor',
  'dataRegistro',
  'valorInicial',
  'situacao',
  'dataHomologacao',
  'id',
] as const;

export class ListarAcordosDto extends PaginationDto {
  @filtroId() processoId?: number;
  /** Acordos de um devedor (pessoa), com ou sem processo. */
  @filtroId() devedorId?: number;
  @filtroData('Registro a partir de') registroDe?: string;
  @filtroData('Registro até') registroAte?: string;
  @filtroData('Homologação a partir de') homologadoDe?: string;
  @filtroData('Homologação até') homologadoAte?: string;
  @filtroId() faseId?: number;
  @filtroId() situacaoId?: number;

  @ApiPropertyOptional({ enum: ['todos', 'homologados', 'em-andamento'] })
  @IsOptional()
  @IsIn(['todos', 'homologados', 'em-andamento'])
  homologacao?: 'todos' | 'homologados' | 'em-andamento';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  busca?: string;

  @ApiPropertyOptional({ enum: ORDENS_ACORDO })
  @IsOptional()
  @IsIn(ORDENS_ACORDO)
  ordem?: (typeof ORDENS_ACORDO)[number];

  @ApiPropertyOptional({ enum: ['asc', 'desc'] })
  @IsOptional()
  @IsIn(['asc', 'desc'])
  direcao?: 'asc' | 'desc';
}

export class PagamentoParcelaDto {
  @ApiProperty({ example: '2026-12-16' })
  @IsDateString({ strict: true }, { message: 'Informe a data do pagamento.' })
  dataRecebimento: string;

  @ApiProperty({ example: 500 })
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'Informe o valor pago.' })
  @Min(0.01)
  @Max(9_999_999_999_999)
  valorRecebido: number;
}

export class AndamentoAcordoDto {
  @ApiProperty({ example: '2026-12-16' })
  @IsDateString({ strict: true }, { message: 'Informe a data.' })
  data: string;

  @ApiProperty()
  @IsString()
  @vazioParaNull()
  @IsNotEmpty({ message: 'Escreva o andamento.' })
  @MaxLength(8000)
  texto: string;
}
