/*
 * Consulta devedores (Jurídico › Cobranças/Execuções): relatórios de cobrança. Exige o
 * módulo Jurídico e o recurso cobrancas. Só leitura.
 */
import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  RequireFeature,
  RequireModule,
} from 'src/modules/auth/decorators/require-module.decorator';
import { RelatoriosDevedoresService } from './relatorios.service';
import { RelatorioDevedoresDto } from './dto/relatorios.dto';

@ApiTags('Jurídico - Cobranças')
@ApiBearerAuth()
@RequireModule('juridico')
@RequireFeature('cobrancas')
@Controller({ path: 'juridico/cobrancas/relatorios', version: '1' })
export class RelatoriosDevedoresController {
  constructor(private readonly service: RelatoriosDevedoresService) {}

  @Get('prescricoes')
  @ApiOperation({ summary: 'Devedores sem processo com parcelas prescritas' })
  prescricoes(@Query() f: RelatorioDevedoresDto) {
    return this.service.prescricoes(f);
  }

  @Get('totalizacoes')
  @ApiOperation({ summary: 'Totalização dos devedores por UF' })
  totalizacoes(@Query() f: RelatorioDevedoresDto) {
    return this.service.totalizacoes(f);
  }

  @Get('ajuizamentos')
  @ApiOperation({ summary: 'Produção de ajuizamentos no período' })
  ajuizamentos(@Query() f: RelatorioDevedoresDto) {
    return this.service.ajuizamentos(f);
  }

  @Get('acordos')
  @ApiOperation({ summary: 'Produção de acordos no período' })
  acordos(@Query() f: RelatorioDevedoresDto) {
    return this.service.producaoAcordos(f);
  }

  @Get('extrato-uf')
  @ApiOperation({ summary: 'Extrato de acordos por UF' })
  extratoPorUf(@Query() f: RelatorioDevedoresDto) {
    return this.service.extratoPorUf(f);
  }
}
