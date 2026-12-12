import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional, IsBoolean, IsInt, IsEmail, Min, Max, MaxLength } from 'class-validator';
import { Type } from 'class-transformer';

export class SmtpTestDto {
  @ApiProperty({ example: 'destinatario@email.com' })
  @IsEmail({}, { message: 'Informe um e-mail válido para o destinatário' })
  destinatario: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  @MaxLength(255)
  host?: string;

  @ApiPropertyOptional()
  @IsInt()
  @Min(1)
  @Max(65535)
  @IsOptional()
  @Type(() => Number)
  porta?: number;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  @MaxLength(255)
  usuario?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  @MaxLength(500)
  senha?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  @MaxLength(255)
  remetente?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  @MaxLength(255)
  nomePadrao?: string;

  @ApiPropertyOptional({ example: false })
  @IsBoolean()
  @IsOptional()
  ignorarCertificado?: boolean;
}

export class SmtpConfigDto {
  @ApiPropertyOptional({ example: 'contato@empresa.com.br' })
  @IsString()
  @IsOptional()
  @MaxLength(255)
  remetente?: string;

  @ApiPropertyOptional({ example: 'Global Office' })
  @IsString()
  @IsOptional()
  @MaxLength(255)
  nomePadrao?: string;

  @ApiPropertyOptional({ example: 'smtp.gmail.com' })
  @IsString()
  @IsOptional()
  @MaxLength(255)
  host?: string;

  @ApiPropertyOptional({ example: 587 })
  @IsInt()
  @Min(1)
  @Max(65535)
  @IsOptional()
  @Type(() => Number)
  porta?: number;

  @ApiPropertyOptional({ example: 'usuario@gmail.com' })
  @IsString()
  @IsOptional()
  @MaxLength(255)
  usuario?: string;

  @ApiPropertyOptional({ example: 'senha-secreta' })
  @IsString()
  @IsOptional()
  @MaxLength(500)
  senha?: string;

  @ApiPropertyOptional({ example: false })
  @IsBoolean()
  @IsOptional()
  copiaAutomatica?: boolean;

  @ApiPropertyOptional({ example: false, description: 'Aceitar certificado não confirmado (não recomendado)' })
  @IsBoolean()
  @IsOptional()
  ignorarCertificado?: boolean;
}
