import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { GestaoCobrancaService } from './gestao-cobranca.service';
import { RequireModule, RequireFeature } from '../auth/decorators/require-module.decorator';
import { RequirePermission } from 'src/modules/auth/decorators/require-permission.decorator';

@ApiTags('Gestão de Cobrança')
@ApiBearerAuth()
@RequireModule('financeiro')
@RequireFeature('gestao-cobranca')
@Controller({ path: 'gestao-cobranca/negociacoes', version: '1' })
export class CobrancaNegociacoesController {
  constructor(private readonly service: GestaoCobrancaService) {}

  @Get('parcelas/:cobrancaId')
  @ApiOperation({ summary: 'Listar as parcelas geradas por negociação para uma cobrança' })
  findParcelas(@Param('cobrancaId', ParseIntPipe) cobrancaId: number) {
    return this.service.findParcelasDaCobranca(cobrancaId);
  }

  @RequirePermission('cobranca-registros', 'create')
  @Post()
  @ApiOperation({ summary: 'Negociar parcelamento: consolida débitos selecionados em parcelas' })
  create(
    @Body() body: { cobrancaId?: number; registroIds?: number[]; quantidadeParcelas?: number; primeiroVencimento?: string },
  ) {
    return this.service.createNegociacao(body);
  }

  @RequirePermission('cobranca-registros', 'delete')
  @Delete(':id')
  @ApiOperation({ summary: 'Desfazer uma negociação (restaura os débitos originais e remove as parcelas)' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.service.desfazerNegociacao(id);
  }
}
