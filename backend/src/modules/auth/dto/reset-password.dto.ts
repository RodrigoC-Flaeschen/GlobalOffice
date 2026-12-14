import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty } from 'class-validator';

export class AuthResetPasswordDto {
  @ApiProperty({ description: 'Token de redefinição recebido por e-mail' })
  @IsString({ message: 'O token é obrigatório.' })
  @IsNotEmpty({ message: 'O token não pode estar vazio.' })
  token: string;

  @ApiProperty({ example: 'NovaSenha2026', description: 'Nova senha (qualquer senha, só não pode ficar vazia)' })
  @IsString({ message: 'A senha deve ser um texto.' })
  @IsNotEmpty({ message: 'A senha é obrigatória.' })
  newPassword: string;
}
