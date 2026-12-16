import { ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

export class CreatePastaAutomaticaDto {
  @ApiPropertyOptional({ example: 'PJ-', description: 'Texto antes do número' })
  @IsOptional()
  @IsString()
  @MaxLength(10)
  prefixo?: string;

  @ApiPropertyOptional({ description: 'Último número já usado' })
  @IsOptional()
  @IsInt({ message: 'O contador precisa ser um número inteiro.' })
  @Min(0)
  @Max(2_000_000_000)
  contador?: number;

  @ApiPropertyOptional({
    minimum: 1,
    maximum: 12,
    description: 'Dígitos do número',
  })
  @IsOptional()
  @IsInt()
  @Min(1, { message: 'O tamanho vai de 1 a 12 dígitos.' })
  @Max(12, { message: 'O tamanho vai de 1 a 12 dígitos.' })
  tamanho?: number;

  @ApiPropertyOptional()
  @ValidateIf((_o, v) => v !== null && v !== undefined)
  @IsString()
  @MaxLength(200)
  detalhamento?: string | null;

  @ApiPropertyOptional({ description: 'Regra usada no cadastro de processos' })
  @IsOptional()
  @IsBoolean()
  padrao?: boolean;
}

export class UpdatePastaAutomaticaDto extends PartialType(
  CreatePastaAutomaticaDto,
) {}
