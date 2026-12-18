/*
 * FinanceiroController — endpoints REST do módulo Financeiro.
 * Prefixo base: /v1/financeiro
 * Todos os endpoints exigem autenticação JWT (guard global).
 * Isolamento multi-tenant aplicado pelo service.
 */
import { documentUploadOptions, resolveUploadedPath, sendUploadedFile, memoryUploadOptions } from 'src/common/upload';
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
  UseInterceptors,
  UploadedFile,
  BadRequestException,
  Res,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiConsumes } from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { FinanceiroService } from './financeiro.service';
import { decodeOfxBuffer } from './ofx-parser.util';
import { RequireModule } from '../auth/decorators/require-module.decorator';
import { RequirePermission } from 'src/modules/auth/decorators/require-permission.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';

@ApiTags('Financeiro')
@ApiBearerAuth()
@RequireModule('financeiro')
@Controller({ path: 'financeiro', version: '1' })
export class FinanceiroController {
  constructor(private readonly service: FinanceiroService) {}

  // ─── Modelos de Notas ───────────────────────────────────────────────────────

  @Get('config/modelos-notas')
  @ApiOperation({ summary: 'Listar modelos de notas do tenant' })
  findAllModelosNotas() {
    return this.service.findAllModelosNotas();
  }

  @RequirePermission('modelos-notas', 'create')
  @Post('config/modelos-notas')
  @ApiOperation({ summary: 'Criar modelo de nota' })
  createModeloNota(@Body() body: any) {
    return this.service.createModeloNota(body);
  }

  @RequirePermission('modelos-notas', 'edit')
  @Put('config/modelos-notas/:id')
  @ApiOperation({ summary: 'Atualizar modelo de nota' })
  updateModeloNota(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: any,
  ) {
    return this.service.updateModeloNota(id, body);
  }

  @RequirePermission('modelos-notas', 'edit')
  @Put('config/modelos-notas/:id/padrao')
  @ApiOperation({ summary: 'Definir modelo de nota como padrão' })
  setPadraoModeloNota(
    @Param('id', ParseIntPipe) id: number
  ) {
    return this.service.setPadraoModeloNota(id);
  }

  @RequirePermission('modelos-notas', 'delete')
  @Delete('config/modelos-notas/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover modelo de nota' })
  removeModeloNota(
    @Param('id', ParseIntPipe) id: number
  ) {
    return this.service.removeModeloNota(id);
  }

  // ─── Receitas ────────────────────────────────────────────────────────────────

  @Get('receitas')
  @ApiOperation({ summary: 'Listar receitas do tenant' })
  findAllReceitas(
    @Query() query: Record<string, string>,
  ) {
    return this.service.findAllReceitas(query);
  }

  @RequirePermission('receitas-lancamento', 'create')
  @Post('receitas')
  @ApiOperation({ summary: 'Criar receita' })
  createReceita(@Body() body: any) {
    return this.service.createReceita(body);
  }

  @Get('receitas/relatorio/titulos')
  @ApiOperation({ summary: 'Relatório de títulos (parcelas) de receitas filtradas, com itens opcionais' })
  findRelatorioTitulosReceitas(
    @Query() query: Record<string, string>,
  ) {
    const incluirItens = query.incluir_itens === 'true';
    return this.service.findRelatorioTitulosReceitas(query, incluirItens);
  }

  @Get('receitas/:id')
  @ApiOperation({ summary: 'Detalhe de receita com parcelas' })
  findOneReceita(
    @Param('id', ParseIntPipe) id: number
  ) {
    return this.service.findOneReceita(id);
  }

  @RequirePermission('receitas-lancamento', 'edit')
  @Put('receitas/:id')
  @ApiOperation({ summary: 'Atualizar receita' })
  updateReceita(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: any,
  ) {
    return this.service.updateReceita(id, body);
  }

  @RequirePermission('receitas-lancamento', 'delete')
  @Delete('receitas/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover receita (soft delete; apenas status=aberto)' })
  removeReceita(
    @Param('id', ParseIntPipe) id: number
  ) {
    return this.service.removeReceita(id);
  }

  @RequirePermission('receitas-lancamento', 'edit')
  @Put('receitas/:id/quitar')
  @ApiOperation({ summary: 'Quitar a receita (quita todas as parcelas em aberto)' })
  quitarReceita(
    @Param('id', ParseIntPipe) id: number
  ) {
    return this.service.quitarReceita(id);
  }

  @RequirePermission('receitas-lancamento', 'edit')
  @Put('receitas/:id/estornar')
  @ApiOperation({ summary: 'Estornar a quitação da receita, voltando as parcelas para aberto' })
  estornarReceita(
    @Param('id', ParseIntPipe) id: number
  ) {
    return this.service.estornarReceita(id);
  }

  @Get('receitas/:id/parcelas')
  @ApiOperation({ summary: 'Listar parcelas de uma receita' })
  findParcelasReceita(
    @Param('id', ParseIntPipe) id: number
  ) {
    return this.service.findParcelasReceita(id);
  }

  @RequirePermission('receitas-lancamento', 'edit')
  @Put('parcelas-receita/:id/quitar')
  @ApiOperation({ summary: 'Quitar parcela de receita' })
  quitarParcelaReceita(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: any,
  ) {
    return this.service.quitarParcelaReceita(id, body);
  }

  @RequirePermission('receitas-lancamento', 'edit')
  @Put('parcelas-receita/:id/estornar')
  @ApiOperation({ summary: 'Estornar parcela de receita' })
  estornarParcelaReceita(
    @Param('id', ParseIntPipe) id: number
  ) {
    return this.service.estornarParcelaReceita(id);
  }

  @RequirePermission('receitas-lancamento', 'edit')
  @Put('parcelas-receita/:id')
  @ApiOperation({ summary: 'Editar vencimento/valor de uma parcela de receita' })
  updateParcelaReceita(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: any,
  ) {
    return this.service.updateParcelaReceita(id, body);
  }

  @RequirePermission('receitas-lancamento', 'edit')
  @Post('receitas/:id/parcelas/gerar')
  @ApiOperation({ summary: 'Gerar parcelas de uma receita a partir de uma forma de pagamento' })
  gerarParcelasReceita(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: any,
  ) {
    return this.service.gerarParcelasReceita(id, body);
  }

  // ─── Itens de venda da Receita ──────────────────────────────────────────────

  @Get('receitas/:id/itens')
  @ApiOperation({ summary: 'Listar itens de venda de uma receita' })
  findItensReceita(
    @Param('id', ParseIntPipe) id: number
  ) {
    return this.service.findItensReceita(id);
  }

  @RequirePermission('receitas-lancamento', 'edit')
  @Post('receitas/:id/itens')
  @ApiOperation({ summary: 'Gravar item de venda de uma receita' })
  createItemReceita(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: any,
  ) {
    return this.service.createItemReceita(id, body);
  }

  @RequirePermission('receitas-lancamento', 'edit')
  @Put('receitas/itens/:itemId')
  @ApiOperation({ summary: 'Atualizar item de venda de uma receita' })
  updateItemReceita(
    @Param('itemId', ParseIntPipe) itemId: number,
    @Body() body: any,
  ) {
    return this.service.updateItemReceita(itemId, body);
  }

  @RequirePermission('receitas-lancamento', 'edit')
  @Delete('receitas/itens/:itemId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover item de venda de uma receita' })
  removeItemReceita(
    @Param('itemId', ParseIntPipe) itemId: number
  ) {
    return this.service.removeItemReceita(itemId);
  }

  // ─── Anexo de documento da Receita ──────────────────────────────────────────

  @RequirePermission('receitas-lancamento', 'edit')
  @Post('receitas/:id/anexo')
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Anexar documento a uma receita' })
  @UseInterceptors(FileInterceptor('arquivo', documentUploadOptions('receitas')))
  uploadAnexoReceita(
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (!file) throw new BadRequestException('Selecione um arquivo');
    return this.service.uploadAnexoReceita(id, file);
  }

  @Get('receitas/:id/anexo')
  @ApiOperation({ summary: 'Baixar documento anexado a uma receita' })
  async downloadAnexoReceita(
    @Param('id', ParseIntPipe) id: number,
    @Res() res: Response,
  ) {
    const { path, mime, nome } = await this.service.getAnexoReceita(id);
    sendUploadedFile(res, resolveUploadedPath('receitas', path), { nome, mime, inline: true });
  }

  @RequirePermission('receitas-lancamento', 'edit')
  @Delete('receitas/:id/anexo')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover documento anexado a uma receita' })
  removeAnexoReceita(
    @Param('id', ParseIntPipe) id: number
  ) {
    return this.service.removeAnexoReceita(id);
  }

  // ─── Despesas ────────────────────────────────────────────────────────────────

  @Get('despesas')
  @ApiOperation({ summary: 'Listar despesas do tenant' })
  findAllDespesas(
    @Query() query: Record<string, string>,
  ) {
    return this.service.findAllDespesas(query);
  }

  @RequirePermission('despesas-lancamento', 'create')
  @Post('despesas')
  @ApiOperation({ summary: 'Criar despesa' })
  createDespesa(@Body() body: any) {
    return this.service.createDespesa(body);
  }

  @Get('despesas/relatorio/titulos')
  @ApiOperation({ summary: 'Relatório de títulos (parcelas) de despesas filtradas, com itens opcionais' })
  findRelatorioTitulosDespesas(
    @Query() query: Record<string, string>,
  ) {
    const incluirItens = query.incluir_itens === 'true';
    return this.service.findRelatorioTitulosDespesas(query, incluirItens);
  }

  @Get('despesas/:id')
  @ApiOperation({ summary: 'Detalhe de despesa com parcelas' })
  findOneDespesa(
    @Param('id', ParseIntPipe) id: number
  ) {
    return this.service.findOneDespesa(id);
  }

  @RequirePermission('despesas-lancamento', 'edit')
  @Put('despesas/:id')
  @ApiOperation({ summary: 'Atualizar despesa' })
  updateDespesa(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: any,
  ) {
    return this.service.updateDespesa(id, body);
  }

  @RequirePermission('despesas-lancamento', 'delete')
  @Delete('despesas/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover despesa (soft delete; apenas status=aberto)' })
  removeDespesa(
    @Param('id', ParseIntPipe) id: number
  ) {
    return this.service.removeDespesa(id);
  }

  @RequirePermission('despesas-lancamento', 'edit')
  @Put('despesas/:id/quitar')
  @ApiOperation({ summary: 'Quitar a despesa (quita todas as parcelas em aberto)' })
  quitarDespesa(
    @Param('id', ParseIntPipe) id: number
  ) {
    return this.service.quitarDespesa(id);
  }

  @RequirePermission('despesas-lancamento', 'edit')
  @Put('despesas/:id/estornar')
  @ApiOperation({ summary: 'Estornar a quitação da despesa, voltando as parcelas para aberto' })
  estornarDespesa(
    @Param('id', ParseIntPipe) id: number
  ) {
    return this.service.estornarDespesa(id);
  }

  @Get('despesas/:id/parcelas')
  @ApiOperation({ summary: 'Listar parcelas de uma despesa' })
  findParcelasDespesa(
    @Param('id', ParseIntPipe) id: number
  ) {
    return this.service.findParcelasDespesa(id);
  }

  @RequirePermission('despesas-lancamento', 'edit')
  @Put('parcelas-despesa/:id/quitar')
  @ApiOperation({ summary: 'Quitar parcela de despesa' })
  quitarParcelaDespesa(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: any,
  ) {
    return this.service.quitarParcelaDespesa(id, body);
  }

  @RequirePermission('despesas-lancamento', 'edit')
  @Put('parcelas-despesa/:id/estornar')
  @ApiOperation({ summary: 'Estornar parcela de despesa' })
  estornarParcelaDespesa(
    @Param('id', ParseIntPipe) id: number
  ) {
    return this.service.estornarParcelaDespesa(id);
  }

  @RequirePermission('despesas-lancamento', 'edit')
  @Put('parcelas-despesa/:id')
  @ApiOperation({ summary: 'Editar vencimento/valor de uma parcela de despesa' })
  updateParcelaDespesa(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: any,
  ) {
    return this.service.updateParcelaDespesa(id, body);
  }

  @RequirePermission('despesas-lancamento', 'edit')
  @Post('despesas/:id/parcelas/gerar')
  @ApiOperation({ summary: 'Gerar parcelas de uma despesa a partir de uma forma de pagamento' })
  gerarParcelasDespesa(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: any,
  ) {
    return this.service.gerarParcelasDespesa(id, body);
  }

  // ─── Itens de compra da Despesa ─────────────────────────────────────────────

  @Get('despesas/:id/itens')
  @ApiOperation({ summary: 'Listar itens de compra de uma despesa' })
  findItensDespesa(
    @Param('id', ParseIntPipe) id: number
  ) {
    return this.service.findItensDespesa(id);
  }

  @RequirePermission('despesas-lancamento', 'edit')
  @Post('despesas/:id/itens')
  @ApiOperation({ summary: 'Gravar item de compra de uma despesa' })
  createItemDespesa(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: any,
  ) {
    return this.service.createItemDespesa(id, body);
  }

  @RequirePermission('despesas-lancamento', 'edit')
  @Put('despesas/itens/:itemId')
  @ApiOperation({ summary: 'Atualizar item de compra de uma despesa' })
  updateItemDespesa(
    @Param('itemId', ParseIntPipe) itemId: number,
    @Body() body: any,
  ) {
    return this.service.updateItemDespesa(itemId, body);
  }

  @RequirePermission('despesas-lancamento', 'edit')
  @Delete('despesas/itens/:itemId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover item de compra de uma despesa' })
  removeItemDespesa(
    @Param('itemId', ParseIntPipe) itemId: number
  ) {
    return this.service.removeItemDespesa(itemId);
  }

  // ─── Anexo de documento da Despesa ──────────────────────────────────────────

  @RequirePermission('despesas-lancamento', 'edit')
  @Post('despesas/:id/anexo')
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Anexar documento a uma despesa' })
  @UseInterceptors(FileInterceptor('arquivo', documentUploadOptions('despesas')))
  uploadAnexoDespesa(
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (!file) throw new BadRequestException('Selecione um arquivo');
    return this.service.uploadAnexoDespesa(id, file);
  }

  @Get('despesas/:id/anexo')
  @ApiOperation({ summary: 'Baixar documento anexado a uma despesa' })
  async downloadAnexoDespesa(
    @Param('id', ParseIntPipe) id: number,
    @Res() res: Response,
  ) {
    const { path, mime, nome } = await this.service.getAnexoDespesa(id);
    sendUploadedFile(res, resolveUploadedPath('despesas', path), { nome, mime, inline: true });
  }

  @RequirePermission('despesas-lancamento', 'edit')
  @Delete('despesas/:id/anexo')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover documento anexado a uma despesa' })
  removeAnexoDespesa(
    @Param('id', ParseIntPipe) id: number
  ) {
    return this.service.removeAnexoDespesa(id);
  }

  // ─── Rascunhos ───────────────────────────────────────────────────────────────

  @Get('rascunhos')
  @ApiOperation({ summary: 'Listar rascunhos do tenant' })
  findAllRascunhos(
    @Query() query: Record<string, string>,
  ) {
    return this.service.findAllRascunhos(query);
  }

  @RequirePermission('rascunho-lancamento', 'create')
  @Post('rascunhos')
  @ApiOperation({ summary: 'Criar rascunho' })
  createRascunho(@Body() body: any) {
    return this.service.createRascunho(body);
  }

  @Get('rascunhos/:id')
  @ApiOperation({ summary: 'Detalhe de rascunho' })
  findOneRascunho(
    @Param('id', ParseIntPipe) id: number
  ) {
    return this.service.findOneRascunho(id);
  }

  @RequirePermission('rascunho-lancamento', 'edit')
  @Put('rascunhos/:id')
  @ApiOperation({ summary: 'Atualizar rascunho' })
  updateRascunho(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: any,
  ) {
    return this.service.updateRascunho(id, body);
  }

  @RequirePermission('rascunho-lancamento', 'delete')
  @Delete('rascunhos/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover rascunho (soft delete)' })
  removeRascunho(
    @Param('id', ParseIntPipe) id: number
  ) {
    return this.service.removeRascunho(id);
  }

  // ─── Itens do Rascunho ─────────────────────────────────────────────────────

  @Get('rascunhos/:id/itens')
  @ApiOperation({ summary: 'Listar itens de um rascunho' })
  findItensRascunho(
    @Param('id', ParseIntPipe) id: number
  ) {
    return this.service.findItensRascunho(id);
  }

  @RequirePermission('rascunho-lancamento', 'edit')
  @Post('rascunhos/:id/itens')
  @ApiOperation({ summary: 'Adicionar item a um rascunho' })
  createItemRascunho(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.createItemRascunho(id, body);
  }

  @RequirePermission('rascunho-lancamento', 'edit')
  @Put('rascunhos/itens/:itemId')
  @ApiOperation({ summary: 'Atualizar item de um rascunho' })
  updateItemRascunho(
    @Param('itemId', ParseIntPipe) itemId: number,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.updateItemRascunho(itemId, body);
  }

  @RequirePermission('rascunho-lancamento', 'edit')
  @Delete('rascunhos/itens/:itemId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover item de um rascunho' })
  removeItemRascunho(
    @Param('itemId', ParseIntPipe) itemId: number
  ) {
    return this.service.removeItemRascunho(itemId);
  }

  // ─── Parcelas do Rascunho ────────────────────────────────────────────────────

  @Get('rascunhos/:id/parcelas')
  @ApiOperation({ summary: 'Listar parcelas de um rascunho' })
  findParcelasRascunho(
    @Param('id', ParseIntPipe) id: number
  ) {
    return this.service.findParcelasRascunho(id);
  }

  @RequirePermission('rascunho-lancamento', 'edit')
  @Post('rascunhos/:id/parcelas/gerar')
  @ApiOperation({ summary: 'Gerar parcelas de um rascunho' })
  gerarParcelasRascunho(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.gerarParcelasRascunho(id, body);
  }

  @RequirePermission('rascunho-lancamento', 'edit')
  @Put('parcelas-rascunho/:id')
  @ApiOperation({ summary: 'Editar vencimento/valor de uma parcela de rascunho' })
  updateParcelaRascunho(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.updateParcelaRascunho(id, body);
  }

  @RequirePermission('rascunho-lancamento', 'delete')
  @Delete('parcelas-rascunho/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover parcela de rascunho' })
  removeParcelaRascunho(
    @Param('id', ParseIntPipe) id: number
  ) {
    return this.service.removeParcelaRascunho(id);
  }

  // ─── Contratos ───────────────────────────────────────────────────────────────

  @Get('contratos')
  @ApiOperation({ summary: 'Listar contratos do tenant' })
  findAllContratos(
    @Query() query: Record<string, string>,
  ) {
    return this.service.findAllContratos(query);
  }

  @RequirePermission('contratos-cadastro', 'create')
  @Post('contratos')
  @ApiOperation({ summary: 'Criar contrato' })
  createContrato(@Body() body: any) {
    return this.service.createContrato(body);
  }

  @Get('contratos/:id')
  @ApiOperation({ summary: 'Detalhe de contrato' })
  findOneContrato(
    @Param('id', ParseIntPipe) id: number
  ) {
    return this.service.findOneContrato(id);
  }

  @RequirePermission('contratos-cadastro', 'edit')
  @Put('contratos/:id')
  @ApiOperation({ summary: 'Atualizar contrato' })
  updateContrato(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: any,
  ) {
    return this.service.updateContrato(id, body);
  }

  @RequirePermission('contratos-cadastro', 'delete')
  @Delete('contratos/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover contrato (soft delete)' })
  removeContrato(
    @Param('id', ParseIntPipe) id: number
  ) {
    return this.service.removeContrato(id);
  }

  // ─── Títulos de Cobrança ────────────────────────────────────────────────────

  @Get('titulos')
  @ApiOperation({ summary: 'Listar títulos de cobrança do tenant' })
  findAllTitulos(
    @Query() query: Record<string, string>,
  ) {
    return this.service.findAllTitulos(query);
  }

  @RequirePermission('titulos-cobranca', 'create')
  @Post('titulos/gerar')
  @ApiOperation({ summary: 'Gerar faturas (títulos de cobrança) a partir dos contratos ativos que casam com os filtros' })
  gerarFaturas(@Body() body: Record<string, unknown>) {
    return this.service.gerarFaturas(body);
  }

  @Get('config/propostas')
  @ApiOperation({ summary: 'Obter configuração de numeração de propostas do tenant' })
  getConfigProposta() {
    return this.service.getConfigProposta();
  }

  @RequirePermission('propostas', 'edit')
  @Put('config/propostas')
  @ApiOperation({ summary: 'Salvar configuração de numeração de propostas do tenant' })
  saveConfigProposta(@Body() body: Record<string, unknown>) {
    return this.service.saveConfigProposta(body);
  }

  @Get('propostas')
  @ApiOperation({ summary: 'Listar propostas do tenant' })
  findAllPropostas(
    @Query() query: Record<string, string>,
  ) {
    return this.service.findAllPropostas(query);
  }

  @RequirePermission('propostas', 'create')
  @Post('propostas')
  @ApiOperation({ summary: 'Criar proposta' })
  createProposta(@Body() body: Record<string, unknown>) {
    return this.service.createProposta(body);
  }

  @Get('propostas/:id')
  @ApiOperation({ summary: 'Detalhe de proposta, com itens' })
  findOnePropostaComItens(
    @Param('id', ParseIntPipe) id: number
  ) {
    return this.service.findOnePropostaComItens(id);
  }

  @RequirePermission('propostas', 'edit')
  @Put('propostas/:id')
  @ApiOperation({ summary: 'Atualizar proposta' })
  updateProposta(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.updateProposta(id, body);
  }

  @RequirePermission('propostas', 'edit')
  @Put('propostas/:id/status')
  @ApiOperation({ summary: 'Alterar situação da proposta (aprovada/rejeitada/etc)' })
  updatePropostaStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.updatePropostaStatus(id, body);
  }

  @RequirePermission('propostas', 'delete')
  @Delete('propostas/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover proposta (soft delete)' })
  removeProposta(
    @Param('id', ParseIntPipe) id: number
  ) {
    return this.service.removeProposta(id);
  }

  // ─── Configuração de Boletos ───────────────────────────────────────────────────

  @Get('config/boletos')
  @ApiOperation({ summary: 'Listar configurações de boletos do tenant' })
  findAllConfigBoletos() {
    return this.service.findAllConfigBoletos();
  }

  @RequirePermission('config-boletos', 'create')
  @Post('config/boletos')
  @ApiOperation({ summary: 'Criar configuração de boleto' })
  createConfigBoleto(@Body() body: any) {
    return this.service.createConfigBoleto(body);
  }

  @RequirePermission('config-boletos', 'edit')
  @Put('config/boletos/:id')
  @ApiOperation({ summary: 'Atualizar configuração de boleto' })
  updateConfigBoleto(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: any,
  ) {
    return this.service.updateConfigBoleto(id, body);
  }

  @RequirePermission('config-boletos', 'delete')
  @Delete('config/boletos/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover configuração de boleto (soft delete)' })
  removeConfigBoleto(
    @Param('id', ParseIntPipe) id: number
  ) {
    return this.service.removeConfigBoleto(id);
  }

  // ─── Boletos ────────────────────────────────────────────────────────────────

  @Get('boletos')
  @ApiOperation({ summary: 'Listar boletos do tenant' })
  findAllBoletos() {
    return this.service.findAllBoletos();
  }

  @RequirePermission('boletos-cadastro', 'create')
  @Post('boletos')
  @ApiOperation({ summary: 'Criar boleto' })
  createBoleto(@Body() body: any) {
    return this.service.createBoleto(body);
  }

  @RequirePermission('boletos-cadastro', 'edit')
  @Put('boletos/:id')
  @ApiOperation({ summary: 'Atualizar boleto' })
  updateBoleto(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: any,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.updateBoleto(id, body, user);
  }

  @RequirePermission('boletos-cadastro', 'delete')
  @Delete('boletos/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover boleto (soft delete)' })
  removeBoleto(
    @Param('id', ParseIntPipe) id: number
  ) {
    return this.service.removeBoleto(id);
  }

  // ─── Configuração de Comissões ──────────────────────────────────────────────────

  @Get('config/comissoes')
  @ApiOperation({ summary: 'Listar configurações de comissões do tenant' })
  findAllConfigComissoes() {
    return this.service.findAllConfigComissoes();
  }

  @RequirePermission('config-comissoes', 'create')
  @Post('config/comissoes')
  @ApiOperation({ summary: 'Criar configuração de comissão' })
  createConfigComissao(@Body() body: any) {
    return this.service.createConfigComissao(body);
  }

  @RequirePermission('config-comissoes', 'edit')
  @Put('config/comissoes/:id')
  @ApiOperation({ summary: 'Atualizar configuração de comissão' })
  updateConfigComissao(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: any,
  ) {
    return this.service.updateConfigComissao(id, body);
  }

  @RequirePermission('config-comissoes', 'delete')
  @Delete('config/comissoes/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover configuração de comissão (soft delete)' })
  removeConfigComissao(
    @Param('id', ParseIntPipe) id: number
  ) {
    return this.service.removeConfigComissao(id);
  }

  // ─── Conciliação Bancária ───────────────────────────────────────────────────

  @RequirePermission('conciliacao', 'edit')
  @Post('conciliacao/importar-ofx')
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Importar extrato bancário a partir de um arquivo OFX' })
  @UseInterceptors(FileInterceptor('arquivo', memoryUploadOptions({ allowed: ['ofx', 'txt'], maxBytes: 10 * 1024 * 1024 })))
  importarExtratoOfx(
    @Body('contaId') contaId: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) throw new BadRequestException('Selecione o arquivo OFX');
    const conteudo = decodeOfxBuffer(file.buffer);
    return this.service.importarExtratoOfx(contaId ? Number(contaId) : null, conteudo);
  }

  @Get('conciliacao/extrato')
  @ApiOperation({ summary: 'Listar extrato bancário importado (opcionalmente filtrado por conta)' })
  findExtratoBancario(
    @Query('contaId') contaId: string,
    @Query('conciliado') conciliado: string,
  ) {
    return this.service.findExtratoBancario(contaId ? Number(contaId) : null, conciliado);
  }

  @Get('conciliacao/lancamentos')
  @ApiOperation({ summary: 'Listar lançamentos do sistema (receitas/despesas) de uma conta' })
  findLancamentosConciliacao(
    @Query('contaId', ParseIntPipe) contaId: number,
  ) {
    return this.service.findLancamentosConciliacao(contaId);
  }

  @RequirePermission('conciliacao', 'edit')
  @Post('conciliacao/conciliar')
  @ApiOperation({ summary: 'Conciliar extrato importado com os lançamentos do sistema de uma conta' })
  conciliarExtrato(
    @Body('contaId') contaId: string,
  ) {
    if (!contaId) throw new BadRequestException('Selecione a conta bancária');
    return this.service.conciliarExtrato(Number(contaId));
  }

  @RequirePermission('conciliacao', 'edit')
  @Post('conciliacao/extrato/:id/registrar')
  @ApiOperation({ summary: 'Registrar no sistema um lançamento do extrato que não foi encontrado' })
  registrarLancamentoDeExtrato(
    @Param('id', ParseIntPipe) id: number,
    @Body('contaId') contaId: string,
  ) {
    if (!contaId) throw new BadRequestException('Selecione a conta bancária');
    return this.service.registrarLancamentoDeExtrato(id, Number(contaId));
  }

  @RequirePermission('conciliacao', 'edit')
  @Delete('conciliacao/extrato')
  @ApiOperation({ summary: 'Apagar todos os lançamentos do extrato bancário importado' })
  limparExtratoBancario() {
    return this.service.limparExtratoBancario();
  }

  @Get('contas/movimentacao')
  @ApiOperation({ summary: 'Movimentação (receitas/despesas) de uma conta financeira, para a Consulta de Contas' })
  findMovimentacaoConta(
    @Query('contaId', ParseIntPipe) contaId: number,
    @Query('periodoDe') periodoDe: string,
    @Query('periodoAte') periodoAte: string,
    @Query('tipo') tipo: string,
  ) {
    return this.service.findMovimentacaoConta(contaId, periodoDe, periodoAte, tipo);
  }

  @RequirePermission('contas-movimentacao', 'create')
  @Post('contas/movimentacao')
  @ApiOperation({ summary: 'Registrar manualmente uma nova movimentação (crédito ou débito) em uma conta' })
  createMovimentacaoConta(@Body() body: Record<string, unknown>) {
    return this.service.createMovimentacaoConta(body);
  }

  // ─── Relatórios ──────────────────────────────────────────────────────────────

  @Get('fluxo-caixa')
  @ApiOperation({ summary: 'Relatório de fluxo de caixa por mês' })
  getFluxoCaixa(
    @Query() query: Record<string, string>,
  ) {
    return this.service.getFluxoCaixa(query);
  }

  @Get('dre')
  @ApiOperation({ summary: 'Demonstrativo de Resultado do Exercício (DRE)' })
  getDre(
    @Query() query: Record<string, string>,
  ) {
    return this.service.getDre(query);
  }
}
