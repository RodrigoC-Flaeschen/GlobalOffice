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
  UseInterceptors,
  UploadedFile,
  BadRequestException,
  Res,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiConsumes } from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { mkdirSync, createReadStream } from 'fs';
import type { Response } from 'express';
import { FinanceiroService } from './financeiro.service';
import { decodeOfxBuffer } from './ofx-parser.util';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { RequireModule } from '../auth/decorators/require-module.decorator';

@ApiTags('Financeiro')
@ApiBearerAuth()
@RequireModule('financeiro')
@Controller({ path: 'financeiro', version: '1' })
export class FinanceiroController {
  constructor(private readonly service: FinanceiroService) {}

  // ─── Modelos de Notas ───────────────────────────────────────────────────────

  @Get('config/modelos-notas')
  @ApiOperation({ summary: 'Listar modelos de notas do tenant' })
  findAllModelosNotas(@CurrentUser() user: JwtPayload) {
    return this.service.findAllModelosNotas(user);
  }

  @Post('config/modelos-notas')
  @ApiOperation({ summary: 'Criar modelo de nota' })
  createModeloNota(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.service.createModeloNota(body, user);
  }

  @Put('config/modelos-notas/:id')
  @ApiOperation({ summary: 'Atualizar modelo de nota' })
  updateModeloNota(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: any,
  ) {
    return this.service.updateModeloNota(id, body, user);
  }

  @Put('config/modelos-notas/:id/padrao')
  @ApiOperation({ summary: 'Definir modelo de nota como padrão' })
  setPadraoModeloNota(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.setPadraoModeloNota(id, user);
  }

  @Delete('config/modelos-notas/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover modelo de nota' })
  removeModeloNota(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.removeModeloNota(id, user);
  }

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

  @Get('receitas/relatorio/titulos')
  @ApiOperation({ summary: 'Relatório de títulos (parcelas) de receitas filtradas, com itens opcionais' })
  findRelatorioTitulosReceitas(
    @CurrentUser() user: JwtPayload,
    @Query() query: Record<string, string>,
  ) {
    const incluirItens = query.incluir_itens === 'true';
    return this.service.findRelatorioTitulosReceitas(user, query, incluirItens);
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

  @Put('receitas/:id/quitar')
  @ApiOperation({ summary: 'Quitar a receita (quita todas as parcelas em aberto)' })
  quitarReceita(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.quitarReceita(id, user);
  }

  @Put('receitas/:id/estornar')
  @ApiOperation({ summary: 'Estornar a quitação da receita, voltando as parcelas para aberto' })
  estornarReceita(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.estornarReceita(id, user);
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

  @Put('parcelas-receita/:id')
  @ApiOperation({ summary: 'Editar vencimento/valor de uma parcela de receita' })
  updateParcelaReceita(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: any,
  ) {
    return this.service.updateParcelaReceita(id, body, user);
  }

  @Post('receitas/:id/parcelas/gerar')
  @ApiOperation({ summary: 'Gerar parcelas de uma receita a partir de uma forma de pagamento' })
  gerarParcelasReceita(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: any,
  ) {
    return this.service.gerarParcelasReceita(id, body, user);
  }

  // ─── Itens de venda da Receita ──────────────────────────────────────────────

  @Get('receitas/:id/itens')
  @ApiOperation({ summary: 'Listar itens de venda de uma receita' })
  findItensReceita(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.findItensReceita(id, user);
  }

  @Post('receitas/:id/itens')
  @ApiOperation({ summary: 'Gravar item de venda de uma receita' })
  createItemReceita(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: any,
  ) {
    return this.service.createItemReceita(id, body, user);
  }

  @Put('receitas/itens/:itemId')
  @ApiOperation({ summary: 'Atualizar item de venda de uma receita' })
  updateItemReceita(
    @Param('itemId', ParseIntPipe) itemId: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: any,
  ) {
    return this.service.updateItemReceita(itemId, body, user);
  }

  @Delete('receitas/itens/:itemId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover item de venda de uma receita' })
  removeItemReceita(
    @Param('itemId', ParseIntPipe) itemId: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.removeItemReceita(itemId, user);
  }

  // ─── Anexo de documento da Receita ──────────────────────────────────────────

  @Post('receitas/:id/anexo')
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Anexar documento a uma receita' })
  @UseInterceptors(FileInterceptor('arquivo', {
    storage: diskStorage({
      destination: (req, file, cb) => {
        const dir = './uploads/receitas';
        mkdirSync(dir, { recursive: true });
        cb(null, dir);
      },
      filename: (req, file, cb) => {
        const safe = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
        cb(null, `${Date.now()}-${safe}`);
      },
    }),
    limits: { fileSize: 20 * 1024 * 1024 },
  }))
  uploadAnexoReceita(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (!file) throw new BadRequestException('Selecione um arquivo');
    return this.service.uploadAnexoReceita(id, user, file);
  }

  @Get('receitas/:id/anexo')
  @ApiOperation({ summary: 'Baixar documento anexado a uma receita' })
  async downloadAnexoReceita(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Res() res: Response,
  ) {
    const { path, mime, nome } = await this.service.getAnexoReceita(id, user);
    res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(nome || 'arquivo')}"`);
    res.setHeader('Content-Type', mime || 'application/octet-stream');
    createReadStream(path).pipe(res);
  }

  @Delete('receitas/:id/anexo')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover documento anexado a uma receita' })
  removeAnexoReceita(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.removeAnexoReceita(id, user);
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

  @Get('despesas/relatorio/titulos')
  @ApiOperation({ summary: 'Relatório de títulos (parcelas) de despesas filtradas, com itens opcionais' })
  findRelatorioTitulosDespesas(
    @CurrentUser() user: JwtPayload,
    @Query() query: Record<string, string>,
  ) {
    const incluirItens = query.incluir_itens === 'true';
    return this.service.findRelatorioTitulosDespesas(user, query, incluirItens);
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

  @Put('despesas/:id/quitar')
  @ApiOperation({ summary: 'Quitar a despesa (quita todas as parcelas em aberto)' })
  quitarDespesa(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.quitarDespesa(id, user);
  }

  @Put('despesas/:id/estornar')
  @ApiOperation({ summary: 'Estornar a quitação da despesa, voltando as parcelas para aberto' })
  estornarDespesa(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.estornarDespesa(id, user);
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

  @Put('parcelas-despesa/:id')
  @ApiOperation({ summary: 'Editar vencimento/valor de uma parcela de despesa' })
  updateParcelaDespesa(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: any,
  ) {
    return this.service.updateParcelaDespesa(id, body, user);
  }

  @Post('despesas/:id/parcelas/gerar')
  @ApiOperation({ summary: 'Gerar parcelas de uma despesa a partir de uma forma de pagamento' })
  gerarParcelasDespesa(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: any,
  ) {
    return this.service.gerarParcelasDespesa(id, body, user);
  }

  // ─── Itens de compra da Despesa ─────────────────────────────────────────────

  @Get('despesas/:id/itens')
  @ApiOperation({ summary: 'Listar itens de compra de uma despesa' })
  findItensDespesa(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.findItensDespesa(id, user);
  }

  @Post('despesas/:id/itens')
  @ApiOperation({ summary: 'Gravar item de compra de uma despesa' })
  createItemDespesa(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: any,
  ) {
    return this.service.createItemDespesa(id, body, user);
  }

  @Put('despesas/itens/:itemId')
  @ApiOperation({ summary: 'Atualizar item de compra de uma despesa' })
  updateItemDespesa(
    @Param('itemId', ParseIntPipe) itemId: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: any,
  ) {
    return this.service.updateItemDespesa(itemId, body, user);
  }

  @Delete('despesas/itens/:itemId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover item de compra de uma despesa' })
  removeItemDespesa(
    @Param('itemId', ParseIntPipe) itemId: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.removeItemDespesa(itemId, user);
  }

  // ─── Anexo de documento da Despesa ──────────────────────────────────────────

  @Post('despesas/:id/anexo')
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Anexar documento a uma despesa' })
  @UseInterceptors(FileInterceptor('arquivo', {
    storage: diskStorage({
      destination: (req, file, cb) => {
        const dir = './uploads/despesas';
        mkdirSync(dir, { recursive: true });
        cb(null, dir);
      },
      filename: (req, file, cb) => {
        const safe = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
        cb(null, `${Date.now()}-${safe}`);
      },
    }),
    limits: { fileSize: 20 * 1024 * 1024 },
  }))
  uploadAnexoDespesa(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (!file) throw new BadRequestException('Selecione um arquivo');
    return this.service.uploadAnexoDespesa(id, user, file);
  }

  @Get('despesas/:id/anexo')
  @ApiOperation({ summary: 'Baixar documento anexado a uma despesa' })
  async downloadAnexoDespesa(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Res() res: Response,
  ) {
    const { path, mime, nome } = await this.service.getAnexoDespesa(id, user);
    res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(nome || 'arquivo')}"`);
    res.setHeader('Content-Type', mime || 'application/octet-stream');
    createReadStream(path).pipe(res);
  }

  @Delete('despesas/:id/anexo')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover documento anexado a uma despesa' })
  removeAnexoDespesa(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.removeAnexoDespesa(id, user);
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

  // ─── Itens do Rascunho ─────────────────────────────────────────────────────

  @Get('rascunhos/:id/itens')
  @ApiOperation({ summary: 'Listar itens de um rascunho' })
  findItensRascunho(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.findItensRascunho(id, user);
  }

  @Post('rascunhos/:id/itens')
  @ApiOperation({ summary: 'Adicionar item a um rascunho' })
  createItemRascunho(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.createItemRascunho(id, body, user);
  }

  @Put('rascunhos/itens/:itemId')
  @ApiOperation({ summary: 'Atualizar item de um rascunho' })
  updateItemRascunho(
    @Param('itemId', ParseIntPipe) itemId: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.updateItemRascunho(itemId, body, user);
  }

  @Delete('rascunhos/itens/:itemId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover item de um rascunho' })
  removeItemRascunho(
    @Param('itemId', ParseIntPipe) itemId: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.removeItemRascunho(itemId, user);
  }

  // ─── Parcelas do Rascunho ────────────────────────────────────────────────────

  @Get('rascunhos/:id/parcelas')
  @ApiOperation({ summary: 'Listar parcelas de um rascunho' })
  findParcelasRascunho(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.findParcelasRascunho(id, user);
  }

  @Post('rascunhos/:id/parcelas/gerar')
  @ApiOperation({ summary: 'Gerar parcelas de um rascunho' })
  gerarParcelasRascunho(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.gerarParcelasRascunho(id, body, user);
  }

  @Put('parcelas-rascunho/:id')
  @ApiOperation({ summary: 'Editar vencimento/valor de uma parcela de rascunho' })
  updateParcelaRascunho(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.updateParcelaRascunho(id, body, user);
  }

  @Delete('parcelas-rascunho/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover parcela de rascunho' })
  removeParcelaRascunho(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.removeParcelaRascunho(id, user);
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

  // ─── Títulos de Cobrança ────────────────────────────────────────────────────

  @Get('titulos')
  @ApiOperation({ summary: 'Listar títulos de cobrança do tenant' })
  findAllTitulos(
    @CurrentUser() user: JwtPayload,
    @Query() query: Record<string, string>,
  ) {
    return this.service.findAllTitulos(user, query);
  }

  @Post('titulos/gerar')
  @ApiOperation({ summary: 'Gerar faturas (títulos de cobrança) a partir dos contratos ativos que casam com os filtros' })
  gerarFaturas(@CurrentUser() user: JwtPayload, @Body() body: Record<string, unknown>) {
    return this.service.gerarFaturas(body, user);
  }

  @Get('config/propostas')
  @ApiOperation({ summary: 'Obter configuração de numeração de propostas do tenant' })
  getConfigProposta(@CurrentUser() user: JwtPayload) {
    return this.service.getConfigProposta(user);
  }

  @Put('config/propostas')
  @ApiOperation({ summary: 'Salvar configuração de numeração de propostas do tenant' })
  saveConfigProposta(@CurrentUser() user: JwtPayload, @Body() body: Record<string, unknown>) {
    return this.service.saveConfigProposta(body, user);
  }

  @Get('propostas')
  @ApiOperation({ summary: 'Listar propostas do tenant' })
  findAllPropostas(
    @CurrentUser() user: JwtPayload,
    @Query() query: Record<string, string>,
  ) {
    return this.service.findAllPropostas(user, query);
  }

  @Post('propostas')
  @ApiOperation({ summary: 'Criar proposta' })
  createProposta(@CurrentUser() user: JwtPayload, @Body() body: Record<string, unknown>) {
    return this.service.createProposta(body, user);
  }

  @Get('propostas/:id')
  @ApiOperation({ summary: 'Detalhe de proposta, com itens' })
  findOnePropostaComItens(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.findOnePropostaComItens(id, user);
  }

  @Put('propostas/:id')
  @ApiOperation({ summary: 'Atualizar proposta' })
  updateProposta(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.updateProposta(id, body, user);
  }

  @Put('propostas/:id/status')
  @ApiOperation({ summary: 'Alterar situação da proposta (aprovada/rejeitada/etc)' })
  updatePropostaStatus(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.updatePropostaStatus(id, body, user);
  }

  @Delete('propostas/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover proposta (soft delete)' })
  removeProposta(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.removeProposta(id, user);
  }

  // ─── Configuração de Boletos ───────────────────────────────────────────────────

  @Get('config/boletos')
  @ApiOperation({ summary: 'Listar configurações de boletos do tenant' })
  findAllConfigBoletos(@CurrentUser() user: JwtPayload) {
    return this.service.findAllConfigBoletos(user);
  }

  @Post('config/boletos')
  @ApiOperation({ summary: 'Criar configuração de boleto' })
  createConfigBoleto(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.service.createConfigBoleto(body, user);
  }

  @Put('config/boletos/:id')
  @ApiOperation({ summary: 'Atualizar configuração de boleto' })
  updateConfigBoleto(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: any,
  ) {
    return this.service.updateConfigBoleto(id, body, user);
  }

  @Delete('config/boletos/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover configuração de boleto (soft delete)' })
  removeConfigBoleto(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.removeConfigBoleto(id, user);
  }

  // ─── Boletos ────────────────────────────────────────────────────────────────

  @Get('boletos')
  @ApiOperation({ summary: 'Listar boletos do tenant' })
  findAllBoletos(@CurrentUser() user: JwtPayload) {
    return this.service.findAllBoletos(user);
  }

  @Post('boletos')
  @ApiOperation({ summary: 'Criar boleto' })
  createBoleto(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.service.createBoleto(body, user);
  }

  @Put('boletos/:id')
  @ApiOperation({ summary: 'Atualizar boleto' })
  updateBoleto(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: any,
  ) {
    return this.service.updateBoleto(id, body, user);
  }

  @Delete('boletos/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover boleto (soft delete)' })
  removeBoleto(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.removeBoleto(id, user);
  }

  // ─── Configuração de Comissões ──────────────────────────────────────────────────

  @Get('config/comissoes')
  @ApiOperation({ summary: 'Listar configurações de comissões do tenant' })
  findAllConfigComissoes(@CurrentUser() user: JwtPayload) {
    return this.service.findAllConfigComissoes(user);
  }

  @Post('config/comissoes')
  @ApiOperation({ summary: 'Criar configuração de comissão' })
  createConfigComissao(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.service.createConfigComissao(body, user);
  }

  @Put('config/comissoes/:id')
  @ApiOperation({ summary: 'Atualizar configuração de comissão' })
  updateConfigComissao(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: any,
  ) {
    return this.service.updateConfigComissao(id, body, user);
  }

  @Delete('config/comissoes/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover configuração de comissão (soft delete)' })
  removeConfigComissao(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.removeConfigComissao(id, user);
  }

  // ─── Conciliação Bancária ───────────────────────────────────────────────────

  @Post('conciliacao/importar-ofx')
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Importar extrato bancário a partir de um arquivo OFX' })
  @UseInterceptors(FileInterceptor('arquivo'))
  importarExtratoOfx(
    @CurrentUser() user: JwtPayload,
    @Body('contaId') contaId: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) throw new BadRequestException('Selecione o arquivo OFX');
    const conteudo = decodeOfxBuffer(file.buffer);
    return this.service.importarExtratoOfx(contaId ? Number(contaId) : null, conteudo, user);
  }

  @Get('conciliacao/extrato')
  @ApiOperation({ summary: 'Listar extrato bancário importado (opcionalmente filtrado por conta)' })
  findExtratoBancario(
    @CurrentUser() user: JwtPayload,
    @Query('contaId') contaId: string,
    @Query('conciliado') conciliado: string,
  ) {
    return this.service.findExtratoBancario(contaId ? Number(contaId) : null, conciliado, user);
  }

  @Get('conciliacao/lancamentos')
  @ApiOperation({ summary: 'Listar lançamentos do sistema (receitas/despesas) de uma conta' })
  findLancamentosConciliacao(
    @CurrentUser() user: JwtPayload,
    @Query('contaId', ParseIntPipe) contaId: number,
  ) {
    return this.service.findLancamentosConciliacao(contaId, user);
  }

  @Post('conciliacao/conciliar')
  @ApiOperation({ summary: 'Conciliar extrato importado com os lançamentos do sistema de uma conta' })
  conciliarExtrato(
    @CurrentUser() user: JwtPayload,
    @Body('contaId') contaId: string,
  ) {
    if (!contaId) throw new BadRequestException('Selecione a conta bancária');
    return this.service.conciliarExtrato(Number(contaId), user);
  }

  @Post('conciliacao/extrato/:id/registrar')
  @ApiOperation({ summary: 'Registrar no sistema um lançamento do extrato que não foi encontrado' })
  registrarLancamentoDeExtrato(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body('contaId') contaId: string,
  ) {
    if (!contaId) throw new BadRequestException('Selecione a conta bancária');
    return this.service.registrarLancamentoDeExtrato(id, Number(contaId), user);
  }

  @Delete('conciliacao/extrato')
  @ApiOperation({ summary: 'Apagar todos os lançamentos do extrato bancário importado' })
  limparExtratoBancario(@CurrentUser() user: JwtPayload) {
    return this.service.limparExtratoBancario(user);
  }

  @Get('contas/movimentacao')
  @ApiOperation({ summary: 'Movimentação (receitas/despesas) de uma conta financeira, para a Consulta de Contas' })
  findMovimentacaoConta(
    @CurrentUser() user: JwtPayload,
    @Query('contaId', ParseIntPipe) contaId: number,
    @Query('periodoDe') periodoDe: string,
    @Query('periodoAte') periodoAte: string,
    @Query('tipo') tipo: string,
  ) {
    return this.service.findMovimentacaoConta(contaId, periodoDe, periodoAte, tipo, user);
  }

  @Post('contas/movimentacao')
  @ApiOperation({ summary: 'Registrar manualmente uma nova movimentação (crédito ou débito) em uma conta' })
  createMovimentacaoConta(@Body() body: Record<string, unknown>, @CurrentUser() user: JwtPayload) {
    return this.service.createMovimentacaoConta(body, user);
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
