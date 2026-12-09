import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty, MinLength } from 'class-validator';

export class AuthResetPasswordDto {
  @ApiProperty({ description: 'Token de redefinição recebido por e-mail' })
  @IsString({ message: 'O token é obrigatório.' })
  @IsNotEmpty({ message: 'O token não pode estar vazio.' })
  token: string;

  @ApiProperty({ example: 'NovaS3nha!', description: 'Nova senha (mínimo 6 caracteres)' })
  @IsString({ message: 'A senha deve ser um texto.' })
  @IsNotEmpty({ message: 'A senha é obrigatória.' })
  @MinLength(6, { message: 'A senha deve ter no mínimo 6 caracteres.' })
  newPassword: string;
}
