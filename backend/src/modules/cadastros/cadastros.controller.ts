/*
 * CadastrosController — endpoints REST para todos os recursos do módulo Cadastros.
 * Prefixo base: /v1/cadastros
 * Todos os endpoints exigem autenticação JWT (guard global).
 * Isolamento multi-tenant aplicado pelo service.
 */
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
import { diskStorage } from 'multer';
import { mkdirSync } from 'fs';
import { ApiConsumes } from '@nestjs/swagger';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { CadastrosService } from './cadastros.service';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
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
  findAllAdvogados(@CurrentUser() user: JwtPayload) {
    return this.service.findAllAdvogados(user);
  }

  @Get('advogados/:id')
  @MenuItemKeys('advogados')
  @RequireModule('juridico')
  @ApiOperation({ summary: 'Detalhe de advogado' })
  findOneAdvogado(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.findOneAdvogado(id, user);
  }

  @Post('advogados')
  @MenuItemKeys('advogados')
  @RequireModule('juridico')
  @ApiOperation({ summary: 'Criar advogado' })
  createAdvogado(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.service.createAdvogado(body, user);
  }

  @Put('advogados/:id')
  @MenuItemKeys('advogados')
  @RequireModule('juridico')
  @ApiOperation({ summary: 'Atualizar advogado' })
  updateAdvogado(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: any,
  ) {
    return this.service.updateAdvogado(id, body, user);
  }

  @Delete('advogados/:id')
  @MenuItemKeys('advogados')
  @RequireModule('juridico')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover advogado' })
  removeAdvogado(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.removeAdvogado(id, user);
  }

  // ─── Advogados Contrários ──────────────────────────────────────────────────

  @Get('advogados-contrarios')
  @MenuItemKeys('advogado-contrario')
  @RequireModule('juridico')
  @ApiOperation({ summary: 'Listar advogados contrários do tenant' })
  findAllAdvContrarios(@CurrentUser() user: JwtPayload) {
    return this.service.findAllAdvContarios(user);
  }

  @Get('advogados-contrarios/:id')
  @MenuItemKeys('advogado-contrario')
  @RequireModule('juridico')
  @ApiOperation({ summary: 'Detalhe de advogado contrário' })
  findOneAdvContrario(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.findOneAdvContrario(id, user);
  }

  @Post('advogados-contrarios')
  @MenuItemKeys('advogado-contrario')
  @RequireModule('juridico')
  @ApiOperation({ summary: 'Criar advogado contrário' })
  createAdvContrario(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.service.createAdvContrario(body, user);
  }

  @Put('advogados-contrarios/:id')
  @MenuItemKeys('advogado-contrario')
  @RequireModule('juridico')
  @ApiOperation({ summary: 'Atualizar advogado contrário' })
  updateAdvContrario(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: any,
  ) {
    return this.service.updateAdvContrario(id, body, user);
  }

  @Delete('advogados-contrarios/:id')
  @MenuItemKeys('advogado-contrario')
  @RequireModule('juridico')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover advogado contrário' })
  removeAdvContrario(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.removeAdvContrario(id, user);
  }

  // ─── Impostos ───────────────────────────────────────────────────────────────

  @Get('impostos')
  @MenuItemKeys('impostos')
  @RequireModule('financeiro')
  @ApiOperation({ summary: 'Listar impostos do tenant' })
  findAllImpostos(@CurrentUser() user: JwtPayload) {
    return this.service.findAllImpostos(user);
  }

  @Get('impostos/:id')
  @MenuItemKeys('impostos')
  @RequireModule('financeiro')
  @ApiOperation({ summary: 'Detalhe de imposto' })
  findOneImposto(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.findOneImposto(id, user);
  }

  @Post('impostos')
  @MenuItemKeys('impostos')
  @RequireModule('financeiro')
  @ApiOperation({ summary: 'Criar imposto' })
  createImposto(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.service.createImposto(body, user);
  }

  @Put('impostos/:id')
  @MenuItemKeys('impostos')
  @RequireModule('financeiro')
  @ApiOperation({ summary: 'Atualizar imposto' })
  updateImposto(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: any,
  ) {
    return this.service.updateImposto(id, body, user);
  }

  @Delete('impostos/:id')
  @MenuItemKeys('impostos')
  @RequireModule('financeiro')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover imposto' })
  removeImposto(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.removeImposto(id, user);
  }

  // ─── Produtos ───────────────────────────────────────────────────────────────

  @Get('produtos')
  @MenuItemKeys('produtos')
  @ApiOperation({ summary: 'Listar produtos do tenant' })
  findAllProdutos(@CurrentUser() user: JwtPayload) {
    return this.service.findAllProdutos(user);
  }

  @Get('produtos/:id')
  @MenuItemKeys('produtos')
  @ApiOperation({ summary: 'Detalhe de produto' })
  findOneProduto(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.findOneProduto(id, user);
  }

  @Post('produtos')
  @MenuItemKeys('produtos')
  @ApiOperation({ summary: 'Criar produto' })
  createProduto(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.service.createProduto(body, user);
  }

  @Put('produtos/:id')
  @MenuItemKeys('produtos')
  @ApiOperation({ summary: 'Atualizar produto' })
  updateProduto(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: any,
  ) {
    return this.service.updateProduto(id, body, user);
  }

  @Delete('produtos/:id')
  @MenuItemKeys('produtos')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover produto' })
  removeProduto(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.removeProduto(id, user);
  }

  @Patch('produtos/:id/photo')
  @MenuItemKeys('produtos')
  @ApiOperation({ summary: 'Upload de foto do produto' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('photo', {
    storage: diskStorage({
      destination: (req, file, cb) => {
        const dir = './uploads/fotos';
        mkdirSync(dir, { recursive: true });
        cb(null, dir);
      },
      filename: (req, file, cb) => {
        const ext = file.originalname.split('.').pop();
        cb(null, `produto-${req.params.id}-${Date.now()}.${ext}`);
      },
    }),
    limits: { fileSize: 10 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
      if (!file.mimetype.startsWith('image/')) return cb(new Error('Apenas imagens são permitidas'), false);
      cb(null, true);
    },
  }))
  updateProdutoPhoto(
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.updateProdutoPhoto(id, file, user);
  }

  // ─── Serviços ───────────────────────────────────────────────────────────────

  @Get('servicos')
  @MenuItemKeys('servicos')
  @ApiOperation({ summary: 'Listar serviços do tenant' })
  findAllServicos(@CurrentUser() user: JwtPayload) {
    return this.service.findAllServicos(user);
  }

  @Get('servicos/:id')
  @MenuItemKeys('servicos')
  @ApiOperation({ summary: 'Detalhe de serviço' })
  findOneServico(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.findOneServico(id, user);
  }

  @Post('servicos')
  @MenuItemKeys('servicos')
  @ApiOperation({ summary: 'Criar serviço' })
  createServico(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.service.createServico(body, user);
  }

  @Put('servicos/:id')
  @MenuItemKeys('servicos')
  @ApiOperation({ summary: 'Atualizar serviço' })
  updateServico(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: any,
  ) {
    return this.service.updateServico(id, body, user);
  }

  @Delete('servicos/:id')
  @MenuItemKeys('servicos')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover serviço' })
  removeServico(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.removeServico(id, user);
  }

  // ─── Taxas ──────────────────────────────────────────────────────────────────

  @Get('taxas')
  @MenuItemKeys('taxas')
  @ApiOperation({ summary: 'Listar taxas do tenant' })
  findAllTaxas(@CurrentUser() user: JwtPayload) {
    return this.service.findAllTaxas(user);
  }

  @Get('taxas/:id')
  @MenuItemKeys('taxas')
  @ApiOperation({ summary: 'Detalhe de taxa' })
  findOneTaxa(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.findOneTaxa(id, user);
  }

  @Post('taxas')
  @MenuItemKeys('taxas')
  @ApiOperation({ summary: 'Criar taxa' })
  createTaxa(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.service.createTaxa(body, user);
  }

  @Put('taxas/:id')
  @MenuItemKeys('taxas')
  @ApiOperation({ summary: 'Atualizar taxa' })
  updateTaxa(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: any,
  ) {
    return this.service.updateTaxa(id, body, user);
  }

  @Delete('taxas/:id')
  @MenuItemKeys('taxas')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover taxa' })
  removeTaxa(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.removeTaxa(id, user);
  }

  // ─── Contas Financeiras ──────────────────────────────────────────────────────

  @Get('contas-financeiras')
  @MenuItemKeys('contas-financeiras')
  @RequireModule('financeiro')
  @ApiOperation({ summary: 'Listar contas financeiras do tenant' })
  findAllContas(@CurrentUser() user: JwtPayload) {
    return this.service.findAllContas(user);
  }

  @Get('contas-financeiras/:id')
  @MenuItemKeys('contas-financeiras')
  @RequireModule('financeiro')
  @ApiOperation({ summary: 'Detalhe de conta financeira' })
  findOneConta(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.findOneConta(id, user);
  }

  @Post('contas-financeiras')
  @MenuItemKeys('contas-financeiras')
  @RequireModule('financeiro')
  @ApiOperation({ summary: 'Criar conta financeira' })
  createConta(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.service.createConta(body, user);
  }

  @Put('contas-financeiras/:id')
  @MenuItemKeys('contas-financeiras')
  @RequireModule('financeiro')
  @ApiOperation({ summary: 'Atualizar conta financeira' })
  updateConta(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: any,
  ) {
    return this.service.updateConta(id, body, user);
  }

  @Delete('contas-financeiras/:id')
  @MenuItemKeys('contas-financeiras')
  @RequireModule('financeiro')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover conta financeira' })
  removeConta(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.removeConta(id, user);
  }

  // ─── Formas de Pagamento ─────────────────────────────────────────────────────

  @Get('formas-pagamento')
  @MenuItemKeys('formas-pagamento')
  @RequireModule('financeiro')
  @ApiOperation({ summary: 'Listar formas de pagamento do tenant' })
  findAllFormasPgto(@CurrentUser() user: JwtPayload) {
    return this.service.findAllFormasPgto(user);
  }

  @Get('formas-pagamento/:id')
  @MenuItemKeys('formas-pagamento')
  @RequireModule('financeiro')
  @ApiOperation({ summary: 'Detalhe de forma de pagamento' })
  findOneFormaPgto(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.findOneFormaPgto(id, user);
  }

  @Post('formas-pagamento')
  @MenuItemKeys('formas-pagamento')
  @RequireModule('financeiro')
  @ApiOperation({ summary: 'Criar forma de pagamento' })
  createFormaPgto(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.service.createFormaPgto(body, user);
  }

  @Put('formas-pagamento/:id')
  @MenuItemKeys('formas-pagamento')
  @RequireModule('financeiro')
  @ApiOperation({ summary: 'Atualizar forma de pagamento' })
  updateFormaPgto(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: any,
  ) {
    return this.service.updateFormaPgto(id, body, user);
  }

  @Delete('formas-pagamento/:id')
  @MenuItemKeys('formas-pagamento')
  @RequireModule('financeiro')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover forma de pagamento' })
  removeFormaPgto(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.removeFormaPgto(id, user);
  }

  // ─── Plano de Contas ─────────────────────────────────────────────────────────

  @Get('plano-contas')
  @MenuItemKeys('plano-contas', 'impostos', 'produtos', 'servicos', 'taxas', 'estrutura-dre')
  @RequireModule('financeiro')
  @ApiOperation({ summary: 'Listar plano de contas do tenant' })
  findAllPlanoContas(@CurrentUser() user: JwtPayload) {
    return this.service.findAllPlanoContas(user);
  }

  @Get('plano-contas/:id')
  @MenuItemKeys('plano-contas', 'impostos', 'produtos', 'servicos', 'taxas', 'estrutura-dre')
  @RequireModule('financeiro')
  @ApiOperation({ summary: 'Detalhe de conta do plano' })
  findOnePlanoConta(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.findOnePlanoConta(id, user);
  }

  @Post('plano-contas')
  @MenuItemKeys('plano-contas')
  @RequireModule('financeiro')
  @ApiOperation({ summary: 'Criar conta no plano de contas' })
  createPlanoConta(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.service.createPlanoConta(body, user);
  }

  @Put('plano-contas/:id')
  @MenuItemKeys('plano-contas')
  @RequireModule('financeiro')
  @ApiOperation({ summary: 'Atualizar conta do plano de contas' })
  updatePlanoConta(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: any,
  ) {
    return this.service.updatePlanoConta(id, body, user);
  }

  @Delete('plano-contas/:id')
  @MenuItemKeys('plano-contas')
  @RequireModule('financeiro')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover conta do plano de contas' })
  removePlanoConta(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.removePlanoConta(id, user);
  }

  // ─── Grupo Econômico Integrantes ─────────────────────────────────────────────

  @Get('grupo-economico-integrantes/:grupoId')
  @MenuItemKeys('grupos-economicos')
  @ApiOperation({ summary: 'Listar integrantes de um grupo econômico' })
  findGrupoIntegrantes(@Param('grupoId', ParseIntPipe) grupoId: number, @CurrentUser() user: JwtPayload) {
    return this.service.findGrupoIntegrantes(grupoId, user);
  }

  @Post('grupo-economico-integrantes')
  @MenuItemKeys('grupos-economicos')
  @ApiOperation({ summary: 'Adicionar integrante ao grupo econômico' })
  createGrupoIntegrante(@Body() body: any, @CurrentUser() user: JwtPayload) {
    return this.service.createGrupoIntegrante(body, user);
  }

  @Delete('grupo-economico-integrantes/:id')
  @MenuItemKeys('grupos-economicos')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover integrante do grupo econômico' })
  removeGrupoIntegrante(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.removeGrupoIntegrante(id, user);
  }

  // ─── Estrutura DRE ───────────────────────────────────────────────────────────

  @Get('estrutura-dre')
  @MenuItemKeys('estrutura-dre')
  @RequireModule('financeiro')
  findAllEstruturaDre(@CurrentUser() user: JwtPayload) {
    return this.service.findAllEstruturaDre(user);
  }

  @Post('estrutura-dre')
  @MenuItemKeys('estrutura-dre')
  @RequireModule('financeiro')
  createEstruturaDre(@Body() body: any, @CurrentUser() user: JwtPayload) {
    return this.service.createEstruturaDre(body, user);
  }

  @Put('estrutura-dre/:id')
  @MenuItemKeys('estrutura-dre')
  @RequireModule('financeiro')
  updateEstruturaDre(@Param('id', ParseIntPipe) id: number, @Body() body: any, @CurrentUser() user: JwtPayload) {
    return this.service.updateEstruturaDre(id, body, user);
  }

  @Delete('estrutura-dre/:id')
  @MenuItemKeys('estrutura-dre')
  @RequireModule('financeiro')
  @HttpCode(HttpStatus.NO_CONTENT)
  removeEstruturaDre(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.removeEstruturaDre(id, user);
  }
}
