import { Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

export class EnviarMensagemDto {
  @IsString()
  @IsNotEmpty({ message: 'Escreva a mensagem.' })
  @MaxLength(2000)
  texto: string;
}

export class ConversaQueryDto {
  /** Traz as mensagens com id menor que este (para carregar as mais antigas). */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  antesDe?: number;
}
