import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString, IsNotEmpty, IsOptional, IsEnum, IsInt, Min, MaxLength,
  Matches, IsArray, ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { TenantStatus } from '../entities/tenant.entity';

export class TenantModuleInputDto {
  @ApiProperty({ example: 'juridico' })
  @IsString()
  code: string;

  @ApiPropertyOptional({ example: 100 })
  @IsInt()
  @Min(1)
  @IsOptional()
  maxProcessos?: number;
}

export class CreateTenantDto {
  @ApiProperty({ example: 'Escritório Silva & Associados' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  nome: string;

  @ApiProperty({ example: '12.345.678/0001-90', description: 'CNPJ ou CPF formatado' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(18)
  @Matches(
    /^(\d{3}\.\d{3}\.\d{3}-\d{2}|\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2})$/,
    { message: 'Informe um CNPJ (00.000.000/0000-00) ou CPF (000.000.000-00) válido' },
  )
  cnpj: string;

  @ApiPropertyOptional({ enum: TenantStatus, default: TenantStatus.ATIVO })
  @IsEnum(TenantStatus)
  @IsOptional()
  status?: TenantStatus;

  @ApiPropertyOptional({ example: 30, description: 'Dias de trial (quando status=trial)' })
  @IsInt()
  @Min(1)
  @IsOptional()
  trialDays?: number;

  @ApiPropertyOptional({ example: 'Básico' })
  @IsString()
  @IsOptional()
  @MaxLength(80)
  plano?: string;

  @ApiPropertyOptional({ example: 10 })
  @IsInt()
  @Min(1)
  @IsOptional()
  maxUsuarios?: number;

  @ApiPropertyOptional({ type: [TenantModuleInputDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => TenantModuleInputDto)
  @IsOptional()
  modules?: TenantModuleInputDto[];
}
