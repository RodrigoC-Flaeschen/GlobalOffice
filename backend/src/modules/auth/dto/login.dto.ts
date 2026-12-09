/*
 * LoginDto — payload for authenticating a user.
 * CNPJ is optional: when provided, the user is looked up within that tenant.
 * When empty, the system attempts a master-user login.
 * recaptchaToken ("Não sou um robô") is checked by RecaptchaService when
 * RECAPTCHA_SECRET_KEY is configured.
 */
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNotEmpty, MaxLength, IsOptional } from 'class-validator';

export class LoginDto {
  @ApiPropertyOptional({ example: '00000000000100', description: 'CNPJ do escritório (apenas dígitos ou formatado)' })
  @IsOptional()
  @IsString()
  @MaxLength(18)
  cnpj?: string;

  @ApiProperty({ example: 'master', description: 'Login do usuário' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  login: string;

  @ApiProperty({ example: 'Master@2025', description: 'Senha do usuário' })
  @IsString()
  @IsNotEmpty()
  password: string;

  @ApiPropertyOptional({ description: 'Token do reCAPTCHA v2' })
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  recaptchaToken?: string;
}
