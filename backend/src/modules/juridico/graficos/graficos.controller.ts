/*
 * Gráficos judiciais (Jurídico) e os totais do painel da tela inicial. Controller
 * explícito (sem herança) para o teste module-coverage enxergar as rotas.
 */
import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequireModule } from 'src/modules/auth/decorators/require-module.decorator';
import { GraficosService } from './graficos.service';
import { GraficoDto } from './graficos.dto';

@ApiTags('Jurídico - Gráficos')
@ApiBearerAuth()
@RequireModule('juridico')
@Controller({ path: 'juridico/graficos', version: '1' })
export class GraficosController {
  constructor(private readonly service: GraficosService) {}

  @Get()
  @ApiOperation({ summary: 'Quantidade de processos agrupada (barras)' })
  grafico(@Query() filtro: GraficoDto) {
    return this.service.grafico(filtro);
  }

  @Get('totais')
  @ApiOperation({ summary: 'Totalizações da base de processos (tela inicial)' })
  totais() {
    return this.service.totais();
  }
}
