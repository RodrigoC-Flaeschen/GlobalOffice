import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty, MaxLength } from 'class-validator';

export class ForgotPasswordDto {
  @ApiProperty({ example: '00.000.000/0000-00', description: 'CNPJ do escritório' })
  @IsString({ message: 'O CNPJ deve ser um texto.' })
  @IsNotEmpty({ message: 'O CNPJ é obrigatório.' })
  @MaxLength(18, { message: 'O CNPJ deve ter no máximo 18 caracteres.' })
  cnpj: string;

  @ApiProperty({ example: 'joao.silva', description: 'Login do usuário' })
  @IsString({ message: 'O login deve ser um texto.' })
  @IsNotEmpty({ message: 'O login é obrigatório.' })
  @MaxLength(150, { message: 'O login deve ter no máximo 150 caracteres.' })
  login: string;
}
