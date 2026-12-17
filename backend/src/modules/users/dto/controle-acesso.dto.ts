import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsDateString, IsOptional, IsUUID } from 'class-validator';
import { Transform } from 'class-transformer';
import { PaginationDto } from 'src/common/dto/pagination.dto';

/** Filtros da tela Configurações > Controle de Acesso. */
export class ControleAcessoDto extends PaginationDto {
  @ApiPropertyOptional({ description: 'Data inicial (AAAA-MM-DD)' })
  @IsOptional()
  @IsDateString({}, { message: 'Data inicial inválida.' })
  de?: string;

  @ApiPropertyOptional({ description: 'Data final (AAAA-MM-DD)' })
  @IsOptional()
  @IsDateString({}, { message: 'Data final inválida.' })
  ate?: string;

  @ApiPropertyOptional({ description: 'Só os acessos deste usuário' })
  @IsOptional()
  @IsUUID('all', { message: 'Usuário inválido.' })
  userId?: string;

  @ApiPropertyOptional({ description: 'Só usuários vinculados a um cliente' })
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  somenteVinculados?: boolean;
}
