import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { PaginationDto } from 'src/common/dto/pagination.dto';
import { data, idRef, opcional, texto, valor } from '../../dto-comum';
import {
  filtroData,
  filtroId,
} from '../../financeiro/dto/financeiro-processo.dto';

export const STATUS_CONTRATO = [
  'ativo',
  'encerrado',
  'suspenso',
  'cancelado',
] as const;
export type StatusContrato = (typeof STATUS_CONTRATO)[number];

export const TIPOS_PARCELA = [
  'entrada',
  'fixa',
  'recorrente',
  'exito',
] as const;

const ordem =
  <T extends readonly string[]>(valores: T) =>
  (alvo: object, chave: string) => {
    ApiPropertyOptional({ enum: valores })(alvo, chave);
    IsOptional()(alvo, chave);
    IsIn(valores as unknown as string[])(alvo, chave);
  };

export class ContratoHonorariosDto {
  @texto(30) numero?: string | null;

  @ApiProperty({ example: '2026-12-16' })
  @IsDateString({ strict: true }, { message: 'Informe a data do contrato.' })
  dataContrato: string;

  @idRef() escritorioId?: number | null;
  @idRef() processoId?: number | null;

  @ApiProperty()
  @IsInt({ message: 'Escolha o cliente.' })
  @Min(1)
  clienteId: number;

  @idRef() tipoContratoId?: number | null;
  @idRef() servicoId?: number | null;
  @texto(20000) objeto?: string | null;
  @texto(20000) observacoes?: string | null;

  // Percentual no sucesso
  @ApiPropertyOptional({ example: 20 })
  @opcional()
  @IsNumber({ maxDecimalPlaces: 4 }, { message: 'Percentual inválido.' })
  @Min(0)
  @Max(100, { message: 'O percentual vai até 100%.' })
  exitoPercentual?: number | null;
  @data() exitoPrevisao?: string | null;

  // Cobrança fixa
  @valor() entradaValor?: number | null;
  @data() entradaVencimento?: string | null;
  @ApiPropertyOptional({ example: 10 })
  @opcional()
  @IsInt({ message: 'Número de parcelas inválido.' })
  @Min(0)
  @Max(360)
  fixoQtd?: number | null;
  @valor() fixoValor?: number | null;
  @data() fixoPrimeiroVencimento?: string | null;

  // Cobrança recorrente
  @ApiPropertyOptional({ example: 10 })
  @opcional()
  @IsInt({ message: 'Dia de vencimento inválido.' })
  @Min(1)
  @Max(31)
  recorrenteDia?: number | null;
  @valor() recorrenteValor?: number | null;
  @data() recorrenteDe?: string | null;
  @data() recorrenteAte?: string | null;

  @idRef() modeloBoletoId?: number | null;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() enviaEmail?: boolean;
}

export class UpdateContratoHonorariosDto extends PartialType(
  ContratoHonorariosDto,
) {}

export class StatusContratoDto {
  @ApiProperty({ enum: STATUS_CONTRATO })
  @IsIn(STATUS_CONTRATO, { message: 'Situação inválida.' })
  status: StatusContrato;
}

export const ORDENS_CONTRATO = [
  'numero',
  'dataContrato',
  'processo',
  'cliente',
  'valor',
  'status',
  'tipoContrato',
  'id',
] as const;

export class ListarContratosDto extends PaginationDto {
  @ApiPropertyOptional({ enum: STATUS_CONTRATO })
  @IsOptional()
  @IsIn(STATUS_CONTRATO)
  status?: StatusContrato;

  @filtroId() tipoContratoId?: number;
  @filtroId() clienteId?: number;
  @filtroId() processoId?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  busca?: string;

  @ordem(ORDENS_CONTRATO) ordem?: (typeof ORDENS_CONTRATO)[number];
  @ordem(['asc', 'desc'] as const) direcao?: 'asc' | 'desc';
}

export const ORDENS_PARCELA = [
  'numero',
  'cliente',
  'processo',
  'vencimento',
  'valor',
  'tipo',
  'dataRecebimento',
  'id',
] as const;

export class ListarParcelasHonorariosDto extends PaginationDto {
  @filtroId() clienteId?: number;
  @filtroId() processoId?: number;
  @filtroId() contratoId?: number;
  @filtroId() tipoContratoId?: number;

  @ApiPropertyOptional({ enum: TIPOS_PARCELA })
  @IsOptional()
  @IsIn(TIPOS_PARCELA)
  tipo?: (typeof TIPOS_PARCELA)[number];

  @filtroData('Contrato a partir de') contratoDe?: string;
  @filtroData('Contrato até') contratoAte?: string;
  @filtroData('Vencimento a partir de') vencimentoDe?: string;
  @filtroData('Vencimento até') vencimentoAte?: string;

  @ApiPropertyOptional({ enum: STATUS_CONTRATO })
  @IsOptional()
  @IsIn(STATUS_CONTRATO)
  statusContrato?: StatusContrato;

  @ApiPropertyOptional({ enum: ['quitadas', 'atrasadas', 'em-dia'] })
  @IsOptional()
  @IsIn(['quitadas', 'atrasadas', 'em-dia'])
  situacao?: 'quitadas' | 'atrasadas' | 'em-dia';

  @ordem(ORDENS_PARCELA) ordem?: (typeof ORDENS_PARCELA)[number];
  @ordem(['asc', 'desc'] as const) direcao?: 'asc' | 'desc';
}

export class EditarParcelaHonorariosDto {
  @ApiProperty({ example: '2027-01-10' })
  @IsDateString({ strict: true }, { message: 'Informe o vencimento.' })
  vencimento: string;

  @ApiProperty({ example: 500 })
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'Informe o valor.' })
  @Min(0.01, { message: 'Informe o valor.' })
  @Max(9_999_999_999_999)
  valor: number;
}
