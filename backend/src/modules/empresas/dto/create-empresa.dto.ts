/*
 * CreateEmpresaDto — DTO de criação/atualização de empresa.
 * Todos os campos são opcionais exceto razaoSocial.
 */
import { IsString, IsOptional, IsBoolean, IsEmail, IsInt, IsNotEmpty, MaxLength, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type, Transform } from 'class-transformer';

const emptyToUndefined = () => Transform(({ value }) => (value === '' ? undefined : value));

export class CreateEmpresaDto {
  @ApiProperty({ description: 'Razão Social da empresa' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  razaoSocial: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(20)
  cnpj?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  principal?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  logomarca?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  fantasia?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(50)
  inscricaoEstadual?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(50)
  inscricaoMunicipal?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(20)
  cnae?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(10)
  cep?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(300)
  endereco?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(20)
  numero?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  complemento?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  bairro?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  cidade?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2)
  uf?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(20)
  codMunicipio?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @emptyToUndefined()
  @IsEmail()
  @MaxLength(200)
  emailFinanceiro?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(30)
  telefone?: string;

  @ApiPropertyOptional({ default: 'lucro_presumido' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  regimeTributacao?: string;

  @ApiPropertyOptional({ default: 'nao_optante' })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  optanteSn?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @emptyToUndefined()
  @IsEmail()
  @MaxLength(200)
  emailContador?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(20)
  cnpjContador?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(50)
  codigoContabil?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  enviaNfeIndividuais?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  textoPadraoIss?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(20)
  codTribMunicipio?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  sociedadeUniprofissional?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @emptyToUndefined()
  @IsEmail()
  @MaxLength(200)
  emailAlternativo?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  fluxoCadastroClientes?: string;

  @ApiPropertyOptional({ default: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Type(() => Number)
  prazoPadrao?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  textoBoasVindas?: string;
}
