import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsIn,
  IsNumber,
  IsOptional,
  Matches,
  Min,
} from 'class-validator';
import { PaginationDto } from 'src/common/dto/pagination.dto';

/** Filtros da Consulta devedores (os mesmos para os cinco relatórios). */
export class RelatorioDevedoresDto extends PaginationDto {
  @ApiPropertyOptional({ description: 'Início do período (opcional)' })
  @IsOptional()
  @IsDateString({ strict: true }, { message: 'Data inválida.' })
  de?: string;
  @ApiPropertyOptional({ description: 'Período até (padrão: hoje)' })
  @IsOptional()
  @IsDateString({ strict: true }, { message: 'Data inválida.' })
  ate?: string;
  @ApiPropertyOptional({
    description:
      'Parcelas vencidas até esta data estão prescritas (padrão: 5 anos antes do "até")',
  })
  @IsOptional()
  @IsDateString({ strict: true }, { message: 'Data inválida.' })
  limitePrescricao?: string;
  @ApiPropertyOptional({
    description: 'Só devedores com dívida a partir deste valor',
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  valorCorte?: number;
  @ApiPropertyOptional()
  @IsOptional()
  @Matches(/^[A-Za-z]{2}$/, { message: 'UF inválida.' })
  uf?: string;
  @ApiPropertyOptional({ enum: ['vista', 'parcelado'] })
  @IsOptional()
  @IsIn(['vista', 'parcelado'])
  tipoAcordo?: 'vista' | 'parcelado';
}
