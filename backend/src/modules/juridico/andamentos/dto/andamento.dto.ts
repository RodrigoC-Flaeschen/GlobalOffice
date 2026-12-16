import {
  ApiProperty,
  ApiPropertyOptional,
  PartialType,
  OmitType,
} from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { PaginationDto } from 'src/common/dto/pagination.dto';
import { horario, texto, vazioParaNull } from '../../dto-comum';
import { CORES_ANDAMENTO } from '../andamento.entity';
import type { CorAndamento } from '../andamento.entity';

/** Quem avisar por e-mail ao gravar. */
export class AvisoAndamentoDto {
  @ApiPropertyOptional() @IsOptional() @IsBoolean() advogados?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() gestor?: boolean;
  @texto(200) email?: string | null;
}

export class AndamentoDto {
  @ApiProperty() @IsInt() @Min(1) processoId: number;

  @ApiProperty({ example: '2026-12-16' })
  @IsDateString({ strict: true }, { message: 'Data inválida.' })
  data: string;

  @horario() horario?: string | null;

  @ApiProperty()
  @IsString()
  @vazioParaNull()
  @IsNotEmpty({ message: 'Informe o andamento.' })
  @MaxLength(20000)
  andamento: string;

  @texto(20000) detalhamento?: string | null;
  @texto(20000) despacho?: string | null;
  @texto(200) fonte?: string | null;

  @ApiPropertyOptional({ enum: CORES_ANDAMENTO })
  @IsOptional()
  @IsIn(CORES_ANDAMENTO)
  cor?: CorAndamento;

  @ApiPropertyOptional({ type: AvisoAndamentoDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => AvisoAndamentoDto)
  avisar?: AvisoAndamentoDto;
}

export class UpdateAndamentoDto extends PartialType(
  OmitType(AndamentoDto, ['processoId'] as const),
) {}

export class ListarAndamentosDto extends PaginationDto {
  @ApiProperty() @Type(() => Number) @IsInt() @Min(1) processoId: number;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  busca?: string;
}
