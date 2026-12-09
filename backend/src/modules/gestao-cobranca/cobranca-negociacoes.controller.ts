import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { GestaoCobrancaService } from './gestao-cobranca.service';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { RequireModule } from '../auth/decorators/require-module.decorator';

@ApiTags('Gestão de Cobrança')
@ApiBearerAuth()
@RequireModule('financeiro')
@Controller({ path: 'gestao-cobranca/negociacoes', version: '1' })
export class CobrancaNegociacoesController {
  constructor(private readonly service: GestaoCobrancaService) {}

  @Get('parcelas/:cobrancaId')
  @ApiOperation({ summary: 'Listar as parcelas geradas por negociação para uma cobrança' })
  findParcelas(@Param('cobrancaId', ParseIntPipe) cobrancaId: number, @CurrentUser() user: JwtPayload) {
    return this.service.findParcelasDaCobranca(cobrancaId, user);
  }

  @Post()
  @ApiOperation({ summary: 'Negociar parcelamento: consolida débitos selecionados em parcelas' })
  create(
    @CurrentUser() user: JwtPayload,
    @Body() body: { cobrancaId?: number; registroIds?: number[]; quantidadeParcelas?: number; primeiroVencimento?: string },
  ) {
    return this.service.createNegociacao(body, user);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Desfazer uma negociação (restaura os débitos originais e remove as parcelas)' })
  remove(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.desfazerNegociacao(id, user);
  }
}
