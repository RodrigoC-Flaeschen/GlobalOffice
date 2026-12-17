import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsISO8601,
  IsLatitude,
  IsLongitude,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

const HORA = /^([01]\d|2[0-3]):([0-5]\d)$/;
const MSG_HORA = 'Use horas no formato 08:00.';

export class TurnoDto {
  @ValidateIf((_, v) => v !== null && v !== '')
  @Matches(HORA, { message: MSG_HORA })
  entrada: string | null;

  @ValidateIf((_, v) => v !== null && v !== '')
  @Matches(HORA, { message: MSG_HORA })
  saida: string | null;
}

export class GradeDto {
  @IsString()
  @IsNotEmpty({ message: 'Informe o título da grade.' })
  @MaxLength(100)
  titulo: string;

  @ValidateNested({ each: true })
  @Type(() => TurnoDto)
  @ArrayMaxSize(3)
  turnos: TurnoDto[];

  @IsInt()
  @Min(0)
  @Max(120)
  toleranciaMin: number;

  @IsBoolean()
  extraSabado: boolean;

  @IsBoolean()
  extraDomingo: boolean;

  @IsBoolean()
  extraFeriado: boolean;
}

export class ConfigPontoDto {
  @ValidateIf((_, v) => v !== null)
  @IsLatitude()
  latitude: number | null;

  @ValidateIf((_, v) => v !== null)
  @IsLongitude()
  longitude: number | null;

  @IsInt()
  @Min(10)
  @Max(100_000)
  raioMetros: number;

  @IsIn(['permite', 'bloqueia', 'autorizacao'])
  regraFora: 'permite' | 'bloqueia' | 'autorizacao';
}

export class RegistrarPontoDto {
  @IsOptional()
  @IsLatitude()
  latitude?: number;

  @IsOptional()
  @IsLongitude()
  longitude?: number;
}

export class PeriodoPontoDto {
  @IsOptional()
  @IsUUID()
  userId?: string;

  @IsDateString({}, { message: 'Data inicial inválida.' })
  de: string;

  @IsDateString({}, { message: 'Data final inválida.' })
  ate: string;

  @IsOptional()
  @IsIn(['valida', 'pendente', 'recusada'])
  situacao?: 'valida' | 'pendente' | 'recusada';
}

export class IncluirBatidaDto {
  @IsUUID()
  userId: string;

  @IsISO8601({ strict: true }, { message: 'Data e hora inválidas.' })
  dataHora: string;

  @IsString()
  @IsNotEmpty({ message: 'Informe o motivo do ajuste.' })
  @MaxLength(500)
  motivo: string;
}

export class AlterarBatidaDto {
  @IsISO8601({ strict: true }, { message: 'Data e hora inválidas.' })
  dataHora: string;

  @IsString()
  @IsNotEmpty({ message: 'Informe o motivo do ajuste.' })
  @MaxLength(500)
  motivo: string;
}

export class SituacaoBatidaDto {
  @IsIn(['valida', 'recusada'])
  situacao: 'valida' | 'recusada';
}

export class AbonoDto {
  @IsUUID()
  userId: string;

  @IsDateString({}, { message: 'Data inválida.' })
  data: string;

  @IsInt()
  @Min(1)
  @Max(3)
  turno: number;

  @IsString()
  @IsNotEmpty({ message: 'Informe o tipo de abono.' })
  @MaxLength(300)
  tipoAbono: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  observacao?: string;
}
