import {
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

export class ConfigNfseDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  municipio?: string | null;

  @IsIn(['producao', 'homologacao'])
  ambiente: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  usuarioWebservice?: string | null;

  /** Mascarada ou ausente mantém a atual; vazia apaga. */
  @IsOptional()
  @IsString()
  @MaxLength(200)
  senhaWebservice?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  serieRps?: string | null;

  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsInt()
  @Min(1)
  proximoNumeroRps?: number | null;

  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsNumber()
  @Min(0)
  @Max(100)
  aliquotaIss?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  codigoServico?: string | null;

  @IsInt()
  finalidade: number;

  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsInt()
  regimeApuracaoSn?: number | null;

  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsNumber()
  percentualTributosSn?: number | null;
}
