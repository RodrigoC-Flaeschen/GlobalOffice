import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { PaginationDto } from 'src/common/dto/pagination.dto';
import { data, idRef, texto, vazioParaNull } from '../../dto-comum';
import {
  filtroData,
  filtroId,
} from '../../financeiro/dto/financeiro-processo.dto';

export class JurisprudenciaDto {
  @idRef() ramoDireitoId?: number | null;
  @idRef() classeProcessoId?: number | null;
  @idRef() orgaoJulgadorId?: number | null;
  @idRef() relatorId?: number | null;
  @data() dataJulgamento?: string | null;
  @data() dataPublicacao?: string | null;
  @texto(100) publicacao?: string | null;

  @ApiProperty()
  @vazioParaNull()
  @IsString({ message: 'Informe a ementa.' })
  @IsNotEmpty({ message: 'Informe a ementa.' })
  @MaxLength(20000)
  ementa: string;

  @texto(20000) decisao?: string | null;
}

export class UpdateJurisprudenciaDto extends PartialType(JurisprudenciaDto) {}

/** Palavras separadas por espaço (busca na ementa e na decisão). */
const palavras = () => (alvo: object, chave: string) => {
  ApiPropertyOptional({ description: 'Palavras separadas por espaço' })(
    alvo,
    chave,
  );
  IsOptional()(alvo, chave);
  IsString()(alvo, chave);
  MaxLength(300)(alvo, chave);
};

export const ORDENS_JURISPRUDENCIA = [
  'ramoDireito',
  'classeProcesso',
  'orgaoJulgador',
  'dataJulgamento',
  'dataPublicacao',
  'publicacao',
  'id',
] as const;

export class ListarJurisprudenciasDto extends PaginationDto {
  @filtroId() ramoDireitoId?: number;
  @filtroId() classeProcessoId?: number;
  @filtroId() orgaoJulgadorId?: number;
  @filtroId() relatorId?: number;
  @filtroData('Julgamento de') julgamentoDe?: string;
  @filtroData('Julgamento até') julgamentoAte?: string;
  @filtroData('Publicação de') publicacaoDe?: string;
  @filtroData('Publicação até') publicacaoAte?: string;

  @ApiPropertyOptional({ description: 'Parte do texto da publicação' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  publicacao?: string;

  @ApiPropertyOptional({
    description:
      'Pesquisa rápida: classe, ramo, órgão, relator, publicação, ementa ou decisão',
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  busca?: string;

  @palavras() ementaTodas?: string;
  @palavras() ementaQualquer?: string;
  @palavras() ementaSem?: string;
  @palavras() decisaoTodas?: string;
  @palavras() decisaoQualquer?: string;
  @palavras() decisaoSem?: string;

  @ApiPropertyOptional({ enum: ORDENS_JURISPRUDENCIA })
  @IsOptional()
  @IsIn(ORDENS_JURISPRUDENCIA)
  ordem?: (typeof ORDENS_JURISPRUDENCIA)[number];

  @ApiPropertyOptional({ enum: ['asc', 'desc'] })
  @IsOptional()
  @IsIn(['asc', 'desc'])
  direcao?: 'asc' | 'desc';
}
