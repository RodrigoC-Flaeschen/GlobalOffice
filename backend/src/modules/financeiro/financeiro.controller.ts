/*
 * FinanceiroController — endpoints REST do módulo Financeiro.
 * Prefixo base: /v1/financeiro
 * Todos os endpoints exigem autenticação JWT (guard global).
 * Isolamento multi-tenant aplicado pelo service.
 */
import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  ParseIntPipe,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { FinanceiroService } from './financeiro.service';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { RequireModule } from '../auth/decorators/require-module.decorator';

@ApiTags('Financeiro')
@ApiBearerAuth()
@RequireModule('financeiro')
@Controller({ path: 'financeiro', version: '1' })
export class FinanceiroController {
  constructor(private readonly service: FinanceiroService) {}

  // ─── Receitas ────────────────────────────────────────────────────────────────

  @Get('receitas')
  @ApiOperation({ summary: 'Listar receitas do tenant' })
  findAllReceitas(
    @CurrentUser() user: JwtPayload,
    @Query() query: Record<string, string>,
  ) {
    return this.service.findAllReceitas(user, query);
  }

  @Post('receitas')
  @ApiOperation({ summary: 'Criar receita' })
  createReceita(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.service.createReceita(body, user);
  }

  @Get('receitas/:id')
  @ApiOperation({ summary: 'Detalhe de receita com parcelas' })
  findOneReceita(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.findOneReceita(id, user);
  }

  @Put('receitas/:id')
  @ApiOperation({ summary: 'Atualizar receita' })
  updateReceita(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: any,
  ) {
    return this.service.updateReceita(id, body, user);
  }

  @Delete('receitas/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover receita (soft delete; apenas status=aberto)' })
  removeReceita(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.removeReceita(id, user);
  }

  @Get('receitas/:id/parcelas')
  @ApiOperation({ summary: 'Listar parcelas de uma receita' })
  findParcelasReceita(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.findParcelasReceita(id, user);
  }

  @Put('parcelas-receita/:id/quitar')
  @ApiOperation({ summary: 'Quitar parcela de receita' })
  quitarParcelaReceita(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: any,
  ) {
    return this.service.quitarParcelaReceita(id, body, user);
  }

  @Put('parcelas-receita/:id/estornar')
  @ApiOperation({ summary: 'Estornar parcela de receita' })
  estornarParcelaReceita(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.estornarParcelaReceita(id, user);
  }

  // ─── Despesas ────────────────────────────────────────────────────────────────

  @Get('despesas')
  @ApiOperation({ summary: 'Listar despesas do tenant' })
  findAllDespesas(
    @CurrentUser() user: JwtPayload,
    @Query() query: Record<string, string>,
  ) {
    return this.service.findAllDespesas(user, query);
  }

  @Post('despesas')
  @ApiOperation({ summary: 'Criar despesa' })
  createDespesa(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.service.createDespesa(body, user);
  }

  @Get('despesas/:id')
  @ApiOperation({ summary: 'Detalhe de despesa com parcelas' })
  findOneDespesa(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.findOneDespesa(id, user);
  }

  @Put('despesas/:id')
  @ApiOperation({ summary: 'Atualizar despesa' })
  updateDespesa(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: any,
  ) {
    return this.service.updateDespesa(id, body, user);
  }

  @Delete('despesas/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover despesa (soft delete; apenas status=aberto)' })
  removeDespesa(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.removeDespesa(id, user);
  }

  @Get('despesas/:id/parcelas')
  @ApiOperation({ summary: 'Listar parcelas de uma despesa' })
  findParcelasDespesa(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.findParcelasDespesa(id, user);
  }

  @Put('parcelas-despesa/:id/quitar')
  @ApiOperation({ summary: 'Quitar parcela de despesa' })
  quitarParcelaDespesa(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: any,
  ) {
    return this.service.quitarParcelaDespesa(id, body, user);
  }

  @Put('parcelas-despesa/:id/estornar')
  @ApiOperation({ summary: 'Estornar parcela de despesa' })
  estornarParcelaDespesa(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.estornarParcelaDespesa(id, user);
  }

  // ─── Rascunhos ───────────────────────────────────────────────────────────────

  @Get('rascunhos')
  @ApiOperation({ summary: 'Listar rascunhos do tenant' })
  findAllRascunhos(
    @CurrentUser() user: JwtPayload,
    @Query() query: Record<string, string>,
  ) {
    return this.service.findAllRascunhos(user, query);
  }

  @Post('rascunhos')
  @ApiOperation({ summary: 'Criar rascunho' })
  createRascunho(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.service.createRascunho(body, user);
  }

  @Get('rascunhos/:id')
  @ApiOperation({ summary: 'Detalhe de rascunho' })
  findOneRascunho(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.findOneRascunho(id, user);
  }

  @Put('rascunhos/:id')
  @ApiOperation({ summary: 'Atualizar rascunho' })
  updateRascunho(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: any,
  ) {
    return this.service.updateRascunho(id, body, user);
  }

  @Delete('rascunhos/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover rascunho (soft delete)' })
  removeRascunho(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.removeRascunho(id, user);
  }

  // ─── Contratos ───────────────────────────────────────────────────────────────

  @Get('contratos')
  @ApiOperation({ summary: 'Listar contratos do tenant' })
  findAllContratos(
    @CurrentUser() user: JwtPayload,
    @Query() query: Record<string, string>,
  ) {
    return this.service.findAllContratos(user, query);
  }

  @Post('contratos')
  @ApiOperation({ summary: 'Criar contrato' })
  createContrato(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.service.createContrato(body, user);
  }

  @Get('contratos/:id')
  @ApiOperation({ summary: 'Detalhe de contrato' })
  findOneContrato(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.findOneContrato(id, user);
  }

  @Put('contratos/:id')
  @ApiOperation({ summary: 'Atualizar contrato' })
  updateContrato(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: any,
  ) {
    return this.service.updateContrato(id, body, user);
  }

  @Delete('contratos/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover contrato (soft delete)' })
  removeContrato(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.removeContrato(id, user);
  }

  // ─── Relatórios ──────────────────────────────────────────────────────────────

  @Get('fluxo-caixa')
  @ApiOperation({ summary: 'Relatório de fluxo de caixa por mês' })
  getFluxoCaixa(
    @CurrentUser() user: JwtPayload,
    @Query() query: Record<string, string>,
  ) {
    return this.service.getFluxoCaixa(user, query);
  }

  @Get('dre')
  @ApiOperation({ summary: 'Demonstrativo de Resultado do Exercício (DRE)' })
  getDre(
    @CurrentUser() user: JwtPayload,
    @Query() query: Record<string, string>,
  ) {
    return this.service.getDre(user, query);
  }
}
