import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty } from 'class-validator';

export class TrocarSenhaDto {
  @ApiProperty({ description: 'Senha atual' })
  @IsString({ message: 'Informe a senha atual.' })
  @IsNotEmpty({ message: 'Informe a senha atual.' })
  senhaAtual: string;

  @ApiProperty({ example: 'NovaSenha2026', description: 'Nova senha (qualquer senha, só não pode ficar vazia)' })
  @IsString({ message: 'Informe a nova senha.' })
  @IsNotEmpty({ message: 'Informe a nova senha.' })
  novaSenha: string;
}
