import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import {
  PROVEDORES_IA,
  type ProvedorIa,
} from 'src/modules/ia-config/ia-perguntas.service';

export class EscolherIaDto {
  @ApiProperty({ enum: PROVEDORES_IA })
  @IsIn(PROVEDORES_IA, { message: 'Escolha a IA.' })
  provedor: ProvedorIa;
}

export class AnalisarPublicacaoDto extends EscolherIaDto {
  @ApiPropertyOptional({
    example: 'Resuma esta publicação e diga o que o advogado precisa fazer.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000, { message: 'A pergunta pode ter até 2000 caracteres.' })
  pergunta?: string;
}
