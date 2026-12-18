import {
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

export class ZoomConfigDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  accountId?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  clientId?: string | null;

  /** Mascarado ou ausente mantém o atual; vazio apaga. */
  @IsOptional()
  @IsString()
  @MaxLength(200)
  clientSecret?: string | null;

  @IsOptional()
  @IsBoolean()
  ativo?: boolean;
}

export class CriarReuniaoDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  topico: string;

  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Data inválida.' })
  data: string;

  @Matches(/^\d{2}:\d{2}(:\d{2})?$/, { message: 'Hora inválida.' })
  horaInicio: string;

  @IsOptional()
  @Matches(/^\d{2}:\d{2}(:\d{2})?$/, { message: 'Hora inválida.' })
  horaFim?: string | null;
}
