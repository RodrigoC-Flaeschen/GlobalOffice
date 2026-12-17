/*
 * CRM (Administrativo, módulo exclusivo) — /v1/crm
 * Exige o Administrativo contratado e o recurso 'crm' ligado pela Qualidata em
 * "Módulos exclusivos". Leads e envios: tela crm-leads; mensagens: crm-mensagens.
 */
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  RequireFeature,
  RequireModule,
} from '../auth/decorators/require-module.decorator';
import { RequirePermission } from '../auth/decorators/require-permission.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { CrmService } from './crm.service';
import {
  ContatoDto,
  EnviarDto,
  EstagioDto,
  FiltroLeadsDto,
  LeadDto,
  MensagemDto,
  MoverLeadDto,
  OrdemEstagiosDto,
  PerderLeadDto,
} from './dto';

@ApiTags('CRM')
@ApiBearerAuth()
@RequireModule('administrativo')
@RequireFeature('crm')
@Controller({ path: 'crm', version: '1' })
export class CrmController {
  constructor(private readonly service: CrmService) {}

  // ── Leads ──
  @Get('leads')
  @RequirePermission('crm-leads', 'view')
  @ApiOperation({ summary: 'Leads do funil' })
  listar(@CurrentUser() user: JwtPayload, @Query() filtro: FiltroLeadsDto) {
    return this.service.listar(user, filtro);
  }

  @Get('indicadores')
  @RequirePermission('crm-leads', 'view')
  @ApiOperation({ summary: 'Indicadores do mês' })
  indicadores() {
    return this.service.indicadores();
  }

  @Get('leads/:id')
  @RequirePermission('crm-leads', 'view')
  @ApiOperation({ summary: 'Lead com o histórico de contatos' })
  obter(@Param('id', ParseIntPipe) id: number) {
    return this.service.obter(id);
  }

  @Post('leads')
  @RequirePermission('crm-leads', 'create')
  @ApiOperation({ summary: 'Cadastra um lead' })
  criar(@CurrentUser() user: JwtPayload, @Body() dto: LeadDto) {
    return this.service.criar(user, dto);
  }

  @Put('leads/:id')
  @RequirePermission('crm-leads', 'edit')
  @ApiOperation({ summary: 'Altera um lead' })
  alterar(@Param('id', ParseIntPipe) id: number, @Body() dto: LeadDto) {
    return this.service.alterar(id, dto);
  }

  @Delete('leads/:id')
  @RequirePermission('crm-leads', 'delete')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Exclui um lead' })
  excluir(@Param('id', ParseIntPipe) id: number) {
    return this.service.excluir(id);
  }

  @Put('leads/:id/estagio')
  @RequirePermission('crm-leads', 'edit')
  @ApiOperation({ summary: 'Move o lead para outro estágio do funil' })
  mover(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: MoverLeadDto,
  ) {
    return this.service.mover(user, id, dto.estagioId);
  }

  @Post('leads/:id/perder')
  @RequirePermission('crm-leads', 'edit')
  @ApiOperation({ summary: 'Marca o lead como perdido, com o motivo' })
  perder(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: PerderLeadDto,
  ) {
    return this.service.perder(user, id, dto);
  }

  @Post('leads/:id/reabrir')
  @RequirePermission('crm-leads', 'edit')
  @ApiOperation({ summary: 'Reabre um lead perdido' })
  reabrir(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.service.reabrir(user, id);
  }

  @Post('leads/:id/converter')
  @RequirePermission('crm-leads', 'edit')
  @ApiOperation({ summary: 'Converte o lead em cliente (cadastro de pessoas)' })
  converter(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.service.converter(user, id);
  }

  @Post('leads/:id/contatos')
  @RequirePermission('crm-leads', 'edit')
  @ApiOperation({ summary: 'Registra um contato no histórico do lead' })
  contato(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ContatoDto,
  ) {
    return this.service.registrarContato(user, id, dto);
  }

  @Post('enviar')
  @RequirePermission('crm-leads', 'edit')
  @ApiOperation({
    summary: 'Envia WhatsApp ou e-mail para leads (um, vários ou uma coluna)',
  })
  enviar(@CurrentUser() user: JwtPayload, @Body() dto: EnviarDto) {
    return this.service.enviar(user, dto);
  }

  // ── Estágios do funil (o gestor ajusta) ──
  @Get('estagios')
  @ApiOperation({ summary: 'Estágios do funil' })
  estagios() {
    return this.service.listarEstagios();
  }

  @Post('estagios')
  @RequirePermission('crm-leads', 'edit')
  @ApiOperation({ summary: 'Cria um estágio' })
  criarEstagio(@Body() dto: EstagioDto) {
    return this.service.gravarEstagio(null, dto);
  }

  @Put('estagios/ordem')
  @RequirePermission('crm-leads', 'edit')
  @ApiOperation({ summary: 'Muda a ordem dos estágios' })
  ordem(@Body() dto: OrdemEstagiosDto) {
    return this.service.reordenarEstagios(dto.ids);
  }

  @Put('estagios/:id')
  @RequirePermission('crm-leads', 'edit')
  @ApiOperation({ summary: 'Altera um estágio' })
  alterarEstagio(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: EstagioDto,
  ) {
    return this.service.gravarEstagio(id, dto);
  }

  @Delete('estagios/:id')
  @RequirePermission('crm-leads', 'delete')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Exclui um estágio sem leads' })
  excluirEstagio(@Param('id', ParseIntPipe) id: number) {
    return this.service.excluirEstagio(id);
  }

  // ── Mensagens padrão ──
  @Get('mensagens')
  @ApiOperation({ summary: 'Mensagens padrão' })
  mensagens() {
    return this.service.listarMensagens();
  }

  @Post('mensagens')
  @RequirePermission('crm-mensagens', 'create')
  @ApiOperation({ summary: 'Cria uma mensagem padrão' })
  criarMensagem(@Body() dto: MensagemDto) {
    return this.service.gravarMensagem(null, dto);
  }

  @Put('mensagens/:id')
  @RequirePermission('crm-mensagens', 'edit')
  @ApiOperation({ summary: 'Altera uma mensagem padrão' })
  alterarMensagem(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: MensagemDto,
  ) {
    return this.service.gravarMensagem(id, dto);
  }

  @Delete('mensagens/:id')
  @RequirePermission('crm-mensagens', 'delete')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Exclui uma mensagem padrão' })
  excluirMensagem(@Param('id', ParseIntPipe) id: number) {
    return this.service.excluirMensagem(id);
  }
}
