/*
 * CadastrosController — endpoints REST para todos os recursos do módulo Cadastros.
 * Prefixo base: /v1/cadastros
 * Todos os endpoints exigem autenticação JWT (guard global).
 * Isolamento multi-tenant aplicado pelo service.
 */
import { imageUploadOptions, assertUploadedImage } from 'src/common/upload';
import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Body,
  Param,
  ParseIntPipe,
  HttpCode,
  HttpStatus,
  UseInterceptors,
  UploadedFile,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiConsumes } from '@nestjs/swagger';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { CadastrosService } from './cadastros.service';
import {
  MenuItemKeys,
  RequireModule,
} from '../auth/decorators/require-module.decorator';

@ApiTags('Cadastros')
@ApiBearerAuth()
@RequireModule('administrativo', 'financeiro', 'juridico')
@Controller({ path: 'cadastros', version: '1' })
export class CadastrosController {
  constructor(private readonly service: CadastrosService) {}

  // ─── Advogados ──────────────────────────────────────────────────────────────

  @Get('advogados')
  @MenuItemKeys('advogados')
  @RequireModule('juridico')
  @ApiOperation({ summary: 'Listar advogados do tenant' })
  findAllAdvogados() {
    return this.service.findAllAdvogados();
  }

  @Get('advogados/:id')
  @MenuItemKeys('advogados')
  @RequireModule('juridico')
  @ApiOperation({ summary: 'Detalhe de advogado' })
  findOneAdvogado(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOneAdvogado(id);
  }

  @Post('advogados')
  @MenuItemKeys('advogados')
  @RequireModule('juridico')
  @ApiOperation({ summary: 'Criar advogado' })
  createAdvogado(@Body() body: any) {
    return this.service.createAdvogado(body);
  }

  @Put('advogados/:id')
  @MenuItemKeys('advogados')
  @RequireModule('juridico')
  @ApiOperation({ summary: 'Atualizar advogado' })
  updateAdvogado(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: any,
  ) {
    return this.service.updateAdvogado(id, body);
  }

  @Delete('advogados/:id')
  @MenuItemKeys('advogados')
  @RequireModule('juridico')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover advogado' })
  removeAdvogado(@Param('id', ParseIntPipe) id: number) {
    return this.service.removeAdvogado(id);
  }

  // ─── Advogados Contrários ──────────────────────────────────────────────────

  @Get('advogados-contrarios')
  @MenuItemKeys('advogado-contrario')
  @RequireModule('juridico')
  @ApiOperation({ summary: 'Listar advogados contrários do tenant' })
  findAllAdvContrarios() {
    return this.service.findAllAdvContarios();
  }

  @Get('advogados-contrarios/:id')
  @MenuItemKeys('advogado-contrario')
  @RequireModule('juridico')
  @ApiOperation({ summary: 'Detalhe de advogado contrário' })
  findOneAdvContrario(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOneAdvContrario(id);
  }

  @Post('advogados-contrarios')
  @MenuItemKeys('advogado-contrario')
  @RequireModule('juridico')
  @ApiOperation({ summary: 'Criar advogado contrário' })
  createAdvContrario(@Body() body: any) {
    return this.service.createAdvContrario(body);
  }

  @Put('advogados-contrarios/:id')
  @MenuItemKeys('advogado-contrario')
  @RequireModule('juridico')
  @ApiOperation({ summary: 'Atualizar advogado contrário' })
  updateAdvContrario(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: any,
  ) {
    return this.service.updateAdvContrario(id, body);
  }

  @Delete('advogados-contrarios/:id')
  @MenuItemKeys('advogado-contrario')
  @RequireModule('juridico')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover advogado contrário' })
  removeAdvContrario(@Param('id', ParseIntPipe) id: number) {
    return this.service.removeAdvContrario(id);
  }

  // ─── Impostos ───────────────────────────────────────────────────────────────

  @Get('impostos')
  @MenuItemKeys('impostos')
  @RequireModule('financeiro')
  @ApiOperation({ summary: 'Listar impostos do tenant' })
  findAllImpostos() {
    return this.service.findAllImpostos();
  }

  @Get('impostos/:id')
  @MenuItemKeys('impostos')
  @RequireModule('financeiro')
  @ApiOperation({ summary: 'Detalhe de imposto' })
  findOneImposto(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOneImposto(id);
  }

  @Post('impostos')
  @MenuItemKeys('impostos')
  @RequireModule('financeiro')
  @ApiOperation({ summary: 'Criar imposto' })
  createImposto(@Body() body: any) {
    return this.service.createImposto(body);
  }

  @Put('impostos/:id')
  @MenuItemKeys('impostos')
  @RequireModule('financeiro')
  @ApiOperation({ summary: 'Atualizar imposto' })
  updateImposto(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: any,
  ) {
    return this.service.updateImposto(id, body);
  }

  @Delete('impostos/:id')
  @MenuItemKeys('impostos')
  @RequireModule('financeiro')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover imposto' })
  removeImposto(@Param('id', ParseIntPipe) id: number) {
    return this.service.removeImposto(id);
  }

  // ─── Produtos ───────────────────────────────────────────────────────────────

  @Get('produtos')
  @MenuItemKeys('produtos')
  @ApiOperation({ summary: 'Listar produtos do tenant' })
  findAllProdutos() {
    return this.service.findAllProdutos();
  }

  @Get('produtos/:id')
  @MenuItemKeys('produtos')
  @ApiOperation({ summary: 'Detalhe de produto' })
  findOneProduto(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOneProduto(id);
  }

  @Post('produtos')
  @MenuItemKeys('produtos')
  @ApiOperation({ summary: 'Criar produto' })
  createProduto(@Body() body: any) {
    return this.service.createProduto(body);
  }

  @Put('produtos/:id')
  @MenuItemKeys('produtos')
  @ApiOperation({ summary: 'Atualizar produto' })
  updateProduto(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: any,
  ) {
    return this.service.updateProduto(id, body);
  }

  @Delete('produtos/:id')
  @MenuItemKeys('produtos')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover produto' })
  removeProduto(@Param('id', ParseIntPipe) id: number) {
    return this.service.removeProduto(id);
  }

  @Patch('produtos/:id/photo')
  @MenuItemKeys('produtos')
  @ApiOperation({ summary: 'Upload de foto do produto' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('photo', imageUploadOptions('produto')))
  updateProdutoPhoto(
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile() file: Express.Multer.File
  ) {
    return this.service.updateProdutoPhoto(id, assertUploadedImage(file));
  }

  // ─── Serviços ───────────────────────────────────────────────────────────────

  @Get('servicos')
  @MenuItemKeys('servicos')
  @ApiOperation({ summary: 'Listar serviços do tenant' })
  findAllServicos() {
    return this.service.findAllServicos();
  }

  @Get('servicos/:id')
  @MenuItemKeys('servicos')
  @ApiOperation({ summary: 'Detalhe de serviço' })
  findOneServico(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOneServico(id);
  }

  @Post('servicos')
  @MenuItemKeys('servicos')
  @ApiOperation({ summary: 'Criar serviço' })
  createServico(@Body() body: any) {
    return this.service.createServico(body);
  }

  @Put('servicos/:id')
  @MenuItemKeys('servicos')
  @ApiOperation({ summary: 'Atualizar serviço' })
  updateServico(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: any,
  ) {
    return this.service.updateServico(id, body);
  }

  @Delete('servicos/:id')
  @MenuItemKeys('servicos')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover serviço' })
  removeServico(@Param('id', ParseIntPipe) id: number) {
    return this.service.removeServico(id);
  }

  // ─── Taxas ──────────────────────────────────────────────────────────────────

  @Get('taxas')
  @MenuItemKeys('taxas')
  @ApiOperation({ summary: 'Listar taxas do tenant' })
  findAllTaxas() {
    return this.service.findAllTaxas();
  }

  @Get('taxas/:id')
  @MenuItemKeys('taxas')
  @ApiOperation({ summary: 'Detalhe de taxa' })
  findOneTaxa(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOneTaxa(id);
  }

  @Post('taxas')
  @MenuItemKeys('taxas')
  @ApiOperation({ summary: 'Criar taxa' })
  createTaxa(@Body() body: any) {
    return this.service.createTaxa(body);
  }

  @Put('taxas/:id')
  @MenuItemKeys('taxas')
  @ApiOperation({ summary: 'Atualizar taxa' })
  updateTaxa(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: any,
  ) {
    return this.service.updateTaxa(id, body);
  }

  @Delete('taxas/:id')
  @MenuItemKeys('taxas')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover taxa' })
  removeTaxa(@Param('id', ParseIntPipe) id: number) {
    return this.service.removeTaxa(id);
  }

  // ─── Contas Financeiras ──────────────────────────────────────────────────────

  @Get('contas-financeiras')
  @MenuItemKeys('contas-financeiras')
  @RequireModule('financeiro')
  @ApiOperation({ summary: 'Listar contas financeiras do tenant' })
  findAllContas() {
    return this.service.findAllContas();
  }

  @Get('contas-financeiras/:id')
  @MenuItemKeys('contas-financeiras')
  @RequireModule('financeiro')
  @ApiOperation({ summary: 'Detalhe de conta financeira' })
  findOneConta(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOneConta(id);
  }

  @Post('contas-financeiras')
  @MenuItemKeys('contas-financeiras')
  @RequireModule('financeiro')
  @ApiOperation({ summary: 'Criar conta financeira' })
  createConta(@Body() body: any) {
    return this.service.createConta(body);
  }

  @Put('contas-financeiras/:id')
  @MenuItemKeys('contas-financeiras')
  @RequireModule('financeiro')
  @ApiOperation({ summary: 'Atualizar conta financeira' })
  updateConta(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: any,
  ) {
    return this.service.updateConta(id, body);
  }

  @Delete('contas-financeiras/:id')
  @MenuItemKeys('contas-financeiras')
  @RequireModule('financeiro')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover conta financeira' })
  removeConta(@Param('id', ParseIntPipe) id: number) {
    return this.service.removeConta(id);
  }

  // ─── Formas de Pagamento ─────────────────────────────────────────────────────

  @Get('formas-pagamento')
  @MenuItemKeys('formas-pagamento')
  @RequireModule('financeiro')
  @ApiOperation({ summary: 'Listar formas de pagamento do tenant' })
  findAllFormasPgto() {
    return this.service.findAllFormasPgto();
  }

  @Get('formas-pagamento/:id')
  @MenuItemKeys('formas-pagamento')
  @RequireModule('financeiro')
  @ApiOperation({ summary: 'Detalhe de forma de pagamento' })
  findOneFormaPgto(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOneFormaPgto(id);
  }

  @Post('formas-pagamento')
  @MenuItemKeys('formas-pagamento')
  @RequireModule('financeiro')
  @ApiOperation({ summary: 'Criar forma de pagamento' })
  createFormaPgto(@Body() body: any) {
    return this.service.createFormaPgto(body);
  }

  @Put('formas-pagamento/:id')
  @MenuItemKeys('formas-pagamento')
  @RequireModule('financeiro')
  @ApiOperation({ summary: 'Atualizar forma de pagamento' })
  updateFormaPgto(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: any,
  ) {
    return this.service.updateFormaPgto(id, body);
  }

  @Delete('formas-pagamento/:id')
  @MenuItemKeys('formas-pagamento')
  @RequireModule('financeiro')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover forma de pagamento' })
  removeFormaPgto(@Param('id', ParseIntPipe) id: number) {
    return this.service.removeFormaPgto(id);
  }

  // ─── Plano de Contas ─────────────────────────────────────────────────────────

  @Get('plano-contas')
  @MenuItemKeys('plano-contas', 'impostos', 'produtos', 'servicos', 'taxas', 'estrutura-dre')
  @RequireModule('financeiro')
  @ApiOperation({ summary: 'Listar plano de contas do tenant' })
  findAllPlanoContas() {
    return this.service.findAllPlanoContas();
  }

  @Get('plano-contas/:id')
  @MenuItemKeys('plano-contas', 'impostos', 'produtos', 'servicos', 'taxas', 'estrutura-dre')
  @RequireModule('financeiro')
  @ApiOperation({ summary: 'Detalhe de conta do plano' })
  findOnePlanoConta(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOnePlanoConta(id);
  }

  @Post('plano-contas')
  @MenuItemKeys('plano-contas')
  @RequireModule('financeiro')
  @ApiOperation({ summary: 'Criar conta no plano de contas' })
  createPlanoConta(@Body() body: any) {
    return this.service.createPlanoConta(body);
  }

  @Put('plano-contas/:id')
  @MenuItemKeys('plano-contas')
  @RequireModule('financeiro')
  @ApiOperation({ summary: 'Atualizar conta do plano de contas' })
  updatePlanoConta(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: any,
  ) {
    return this.service.updatePlanoConta(id, body);
  }

  @Delete('plano-contas/:id')
  @MenuItemKeys('plano-contas')
  @RequireModule('financeiro')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover conta do plano de contas' })
  removePlanoConta(@Param('id', ParseIntPipe) id: number) {
    return this.service.removePlanoConta(id);
  }

  // ─── Grupo Econômico Integrantes ─────────────────────────────────────────────

  @Get('grupo-economico-integrantes/:grupoId')
  @MenuItemKeys('grupos-economicos')
  @ApiOperation({ summary: 'Listar integrantes de um grupo econômico' })
  findGrupoIntegrantes(@Param('grupoId', ParseIntPipe) grupoId: number) {
    return this.service.findGrupoIntegrantes(grupoId);
  }

  @Post('grupo-economico-integrantes')
  @MenuItemKeys('grupos-economicos')
  @ApiOperation({ summary: 'Adicionar integrante ao grupo econômico' })
  createGrupoIntegrante(@Body() body: any) {
    return this.service.createGrupoIntegrante(body);
  }

  @Delete('grupo-economico-integrantes/:id')
  @MenuItemKeys('grupos-economicos')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover integrante do grupo econômico' })
  removeGrupoIntegrante(@Param('id', ParseIntPipe) id: number) {
    return this.service.removeGrupoIntegrante(id);
  }

  // ─── Estrutura DRE ───────────────────────────────────────────────────────────

  @Get('estrutura-dre')
  @MenuItemKeys('estrutura-dre')
  @RequireModule('financeiro')
  findAllEstruturaDre() {
    return this.service.findAllEstruturaDre();
  }

  @Post('estrutura-dre')
  @MenuItemKeys('estrutura-dre')
  @RequireModule('financeiro')
  createEstruturaDre(@Body() body: any) {
    return this.service.createEstruturaDre(body);
  }

  @Put('estrutura-dre/:id')
  @MenuItemKeys('estrutura-dre')
  @RequireModule('financeiro')
  updateEstruturaDre(@Param('id', ParseIntPipe) id: number, @Body() body: any) {
    return this.service.updateEstruturaDre(id, body);
  }

  @Delete('estrutura-dre/:id')
  @MenuItemKeys('estrutura-dre')
  @RequireModule('financeiro')
  @HttpCode(HttpStatus.NO_CONTENT)
  removeEstruturaDre(@Param('id', ParseIntPipe) id: number) {
    return this.service.removeEstruturaDre(id);
  }
}
