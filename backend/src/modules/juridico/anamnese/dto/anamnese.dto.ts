import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import {
  PROVEDORES_IA,
  type ProvedorIa,
} from 'src/modules/ia-config/ia-perguntas.service';
import { idRef } from '../../dto-comum';
import { ACOES_RAPIDAS, type AcaoRapida } from '../campos';

/** Os campos das abas vão em `dados` e são conferidos por conferirDados (campos.ts). */
export class SalvarAnamneseDto {
  @ApiProperty({ example: 'Cobrança - Maria Exemplo' })
  @IsString({ message: 'Informe a referência da consulta.' })
  @IsNotEmpty({ message: 'Informe a referência da consulta.' })
  @MaxLength(120)
  referencia: string;

  @idRef() clienteId?: number | null;
  @idRef() processoId?: number | null;

  @ApiProperty({
    example: {
      posicao: 'Polo ativo',
      area: 'Civil',
      tipoAcao: 'Ação de cobrança',
    },
    description: 'Campos das abas, por chave (GET juridico/anamnese/campos)',
  })
  @IsObject({ message: 'Dados da anamnese inválidos.' })
  dados: Record<string, unknown>;
}

export class ConsultarIaDto {
  @ApiProperty({ enum: PROVEDORES_IA })
  @IsIn(PROVEDORES_IA, { message: 'Escolha a IA.' })
  provedor: ProvedorIa;

  @ApiPropertyOptional({ enum: Object.keys(ACOES_RAPIDAS) })
  @IsOptional()
  @IsIn(Object.keys(ACOES_RAPIDAS))
  acao?: AcaoRapida;

  @idRef() clienteId?: number | null;

  /** Consulta salva que recebe a resposta (opcional). */
  @idRef() anamneseId?: number | null;

  @ApiProperty({ description: 'Campos das abas, por chave' })
  @IsObject({ message: 'Dados da anamnese inválidos.' })
  dados: Record<string, unknown>;
}
