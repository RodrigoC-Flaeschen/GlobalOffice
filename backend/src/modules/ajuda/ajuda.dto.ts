import {
  ArrayMaxSize,
  IsArray,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class PerguntaAjudaDto {
  @IsString()
  @IsNotEmpty({ message: 'Escreva a pergunta.' })
  @MaxLength(1000)
  pergunta: string;

  /** Nome da tela em que a pessoa está, para a resposta partir dela. */
  @IsOptional()
  @IsString()
  @MaxLength(200)
  tela?: string;

  /** Telas do menu que a pessoa enxerga, para a IA só indicar o que existe para ela. */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(400)
  @IsString({ each: true })
  @MaxLength(120, { each: true })
  telas?: string[];
}
