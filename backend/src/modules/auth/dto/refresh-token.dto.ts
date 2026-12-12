import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional } from 'class-validator';

/**
 * Pela tela, o token de renovação vai no cookie protegido (session-cookie.ts) e o corpo
 * fica vazio. O campo continua aceito para integrações que não usam navegador.
 */
export class RefreshTokenDto {
  @ApiPropertyOptional({ description: 'Refresh token (opcional: o padrão é o cookie da sessão)' })
  @IsOptional()
  @IsString()
  refreshToken?: string;
}
