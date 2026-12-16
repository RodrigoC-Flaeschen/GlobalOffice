import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { PaginationDto } from 'src/common/dto/pagination.dto';
import { data, opcional, texto, vazioParaNull } from '../../dto-comum';

/** Tira a máscara (pontos, traço, parênteses) antes de validar. */
const soDigitos = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.replace(/\D/g, '') || null : value,
  );

export class PrepostoDto {
  @ApiProperty()
  @IsString()
  @vazioParaNull()
  @IsNotEmpty({ message: 'Informe o nome do preposto.' })
  @MaxLength(150)
  nome: string;

  @ApiPropertyOptional({ example: '529.982.247-25' })
  @soDigitos()
  @opcional()
  @Matches(/^\d{11}$/, { message: 'CPF inválido.' })
  cpf?: string | null;

  @texto(20) rg?: string | null;
  @texto(200) endereco?: string | null;
  @texto(20) numero?: string | null;
  @texto(100) bairro?: string | null;
  @texto(100) cidade?: string | null;

  @ApiPropertyOptional()
  @vazioParaNull()
  @opcional()
  @Matches(/^[A-Z]{2}$/, { message: 'UF inválida.' })
  uf?: string | null;

  @ApiPropertyOptional()
  @soDigitos()
  @opcional()
  @Matches(/^\d{8}$/, { message: 'CEP inválido.' })
  cep?: string | null;

  @texto(20) fone?: string | null;
  @texto(20) celular?: string | null;

  @ApiPropertyOptional()
  @vazioParaNull()
  @opcional()
  @IsEmail({}, { message: 'E-mail inválido.' })
  @MaxLength(200)
  email?: string | null;

  @data() dataNascimento?: string | null;
  @texto(5000) observacao?: string | null;
}

export class UpdatePrepostoDto extends PartialType(PrepostoDto) {}

export const ORDENS_PREPOSTO = [
  'nome',
  'cpf',
  'celular',
  'email',
  'id',
] as const;

export class ListarPrepostosDto extends PaginationDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  busca?: string;

  @ApiPropertyOptional({ enum: ORDENS_PREPOSTO })
  @IsOptional()
  @IsIn(ORDENS_PREPOSTO)
  ordem?: (typeof ORDENS_PREPOSTO)[number];

  @ApiPropertyOptional({ enum: ['asc', 'desc'] })
  @IsOptional()
  @IsIn(['asc', 'desc'])
  direcao?: 'asc' | 'desc';
}
