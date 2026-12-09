import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsOptional, MaxLength } from 'class-validator';

export class CreateProfileDto {
  @ApiProperty()
  @IsString({ message: 'O nome do perfil deve ser um texto.' })
  @IsNotEmpty({ message: 'O nome do perfil é obrigatório.' })
  @MaxLength(100, { message: 'O nome do perfil deve ter no máximo 100 caracteres.' })
  nome: string;

  @ApiPropertyOptional()
  @IsString({ message: 'A descrição deve ser um texto.' })
  @IsOptional()
  descricao?: string;
}
