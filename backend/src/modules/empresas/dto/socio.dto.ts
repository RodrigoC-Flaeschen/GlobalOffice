import {
  IsBoolean,
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  ValidateIf,
} from 'class-validator';

export class SocioDto {
  @IsString()
  @IsNotEmpty({ message: 'Informe o nome do sócio.' })
  @MaxLength(200)
  nome: string;

  /** Nome como aparece no Diário (se vazio, usa o nome do sócio). */
  @IsOptional()
  @IsString()
  @MaxLength(200)
  nomeBusca?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(14)
  cpf?: string | null;

  @ValidateIf((_, v) => v !== null && v !== undefined && v !== '')
  @IsEmail({}, { message: 'E-mail inválido.' })
  @MaxLength(200)
  email?: string | null;

  @IsOptional()
  @IsBoolean()
  buscarDjen?: boolean;

  @IsOptional()
  @IsBoolean()
  ativo?: boolean;
}
