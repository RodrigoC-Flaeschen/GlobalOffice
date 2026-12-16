import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';
import {
  filtroData,
  filtroId,
} from '../financeiro/dto/financeiro-processo.dto';
import { AGRUPAMENTOS, type Agrupamento } from './agrupamentos';

export const SITUACOES_GRAFICO = ['todos', 'ativos', 'encerrados'] as const;

/** Filtros da tela Gráficos judiciais (os mesmos para todos os gráficos). */
export class FiltroGraficosDto {
  @filtroData('Ajuizamento de') ajuizamentoDe?: string;
  @filtroData('Ajuizamento até') ajuizamentoAte?: string;
  @filtroId() clienteId?: number;
  @filtroId() advogadoId?: number;
  @filtroId() foroId?: number;
  @filtroId() acaoId?: number;
  @filtroId() materiaId?: number;

  @ApiPropertyOptional({ enum: SITUACOES_GRAFICO, default: 'todos' })
  @IsOptional()
  @IsIn(SITUACOES_GRAFICO)
  situacao?: (typeof SITUACOES_GRAFICO)[number];
}

export class GraficoDto extends FiltroGraficosDto {
  @ApiPropertyOptional({ enum: AGRUPAMENTOS, default: 'acao' })
  @IsOptional()
  @IsIn(AGRUPAMENTOS)
  agrupar?: Agrupamento;
}
