/*
 * AdministrativoController — endpoints REST para todos os recursos do módulo Administrativo.
 * Todas as rotas exigem autenticação JWT (guard global).
 * Filtro de tenant aplicado automaticamente pelo service.
 * Prefixo base: /v1/administrativo
 */
import { documentUploadOptions, resolveUploadedPath, sendUploadedFile } from 'src/common/upload';
import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  ParseIntPipe,
  Query,
  HttpCode,
  HttpStatus,
  UseInterceptors,
  UploadedFile,
  Res,
  BadRequestException,
} from '@nestjs/common';
import type { Response } from 'express';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiConsumes } from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { AdministrativoService } from './administrativo.service';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { RequireModule } from '../auth/decorators/require-module.decorator';
import { RequirePermission } from 'src/modules/auth/decorators/require-permission.decorator';


@ApiTags('Administrativo')
@ApiBearerAuth()
@RequireModule('administrativo')
@Controller({ path: 'administrativo', version: '1' })
export class AdministrativoController {
  constructor(private readonly service: AdministrativoService) {}

  // ─── Agendas de Atendimento ────────────────────────────────────────────────

  @Get('agendas-atendimento')
  @ApiOperation({ summary: 'Listar agendas de atendimento do tenant' })
  findAllAgendasAtendimento() {
    return this.service.findAllAgendasAtendimento();
  }

  @Get('agendas-atendimento/:id')
  @ApiOperation({ summary: 'Detalhe de agenda de atendimento' })
  findOneAgendaAtendimento(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOneAgendaAtendimento(id);
  }

  @RequirePermission(
    ['agenda-atendimento', 'agenda', 'registro-atendimento'],
    'create',
  )
  @Post('agendas-atendimento')
  @ApiOperation({ summary: 'Criar agenda de atendimento' })
  createAgendaAtendimento(@Body() body: any) {
    return this.service.createAgendaAtendimento(body);
  }

  @RequirePermission(
    ['agenda-atendimento', 'agenda', 'registro-atendimento'],
    'edit',
  )
  @Put('agendas-atendimento/:id')
  @ApiOperation({ summary: 'Atualizar agenda de atendimento' })
  updateAgendaAtendimento(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: any,
  ) {
    return this.service.updateAgendaAtendimento(id, body);
  }

  @RequirePermission(
    ['agenda-atendimento', 'agenda', 'registro-atendimento'],
    'delete',
  )
  @Delete('agendas-atendimento/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover agenda de atendimento' })
  removeAgendaAtendimento(@Param('id', ParseIntPipe) id: number) {
    return this.service.removeAgendaAtendimento(id);
  }

  @RequirePermission(
    ['agenda-atendimento', 'agenda', 'registro-atendimento'],
    'edit',
  )
  @Post('agendas-atendimento/:id/whatsapp')
  @ApiOperation({ summary: 'Enviar confirmação de atendimento ao cliente via WhatsApp' })
  sendWhatsappAgendaAtendimento(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.sendWhatsappAgendaAtendimento(id, user);
  }

  @RequirePermission(
    ['agenda-atendimento', 'agenda', 'registro-atendimento'],
    'edit',
  )
  @Post('agendas-atendimento/:id/email')
  @ApiOperation({ summary: 'Enviar e-mail de confirmação de atendimento ao cliente' })
  sendEmailAgendaAtendimento(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: { destinatario?: string },
  ) {
    return this.service.sendEmailAgendaAtendimento(id, user, body);
  }

  // ─── Agenda Geral ──────────────────────────────────────────────────────────

  @Get('agenda-geral')
  @ApiOperation({ summary: 'Listar agenda geral do tenant' })
  findAllAgendaGeral() {
    return this.service.findAllAgendaGeral();
  }

  @Get('agenda-geral/:id')
  @ApiOperation({ summary: 'Detalhe de item da agenda geral' })
  findOneAgendaGeral(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOneAgendaGeral(id);
  }

  @RequirePermission('agenda', 'create')
  @Post('agenda-geral')
  @ApiOperation({ summary: 'Criar item na agenda geral' })
  createAgendaGeral(@Body() body: any) {
    return this.service.createAgendaGeral(body);
  }

  @RequirePermission('agenda', 'edit')
  @Put('agenda-geral/:id')
  @ApiOperation({ summary: 'Atualizar item da agenda geral' })
  updateAgendaGeral(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: any,
  ) {
    return this.service.updateAgendaGeral(id, body);
  }

  @RequirePermission('agenda', 'delete')
  @Delete('agenda-geral/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover item da agenda geral' })
  removeAgendaGeral(@Param('id', ParseIntPipe) id: number) {
    return this.service.removeAgendaGeral(id);
  }

  // ─── Eventos ───────────────────────────────────────────────────────────────

  @Get('eventos')
  @ApiOperation({ summary: 'Listar eventos do tenant' })
  findAllEventos(@CurrentUser() user: JwtPayload) {
    return this.service.findAllEventos(user);
  }

  @Get('eventos/:id')
  @ApiOperation({ summary: 'Detalhe de evento' })
  findOneEvento(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.findOneEvento(id, user);
  }

  @RequirePermission('registro-eventos', 'create')
  @Post('eventos')
  @ApiOperation({ summary: 'Criar evento' })
  createEvento(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.service.createEvento(body, user);
  }

  @RequirePermission('registro-eventos', 'edit')
  @Put('eventos/:id')
  @ApiOperation({ summary: 'Atualizar evento' })
  updateEvento(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: any,
  ) {
    return this.service.updateEvento(id, body, user);
  }

  @RequirePermission('registro-eventos', 'delete')
  @Delete('eventos/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover evento' })
  removeEvento(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.removeEvento(id, user);
  }

  // ─── Atendimentos ──────────────────────────────────────────────────────────

  @Get('atendimentos')
  @ApiOperation({ summary: 'Listar atendimentos do tenant' })
  findAllAtendimentos(@Query('pessoaId') pessoaId?: string, @Query('modulo') modulo?: string) {
    return this.service.findAllAtendimentos(pessoaId ? Number(pessoaId) : undefined, modulo);
  }

  @Get('atendimentos/:id')
  @ApiOperation({ summary: 'Detalhe de atendimento' })
  findOneAtendimento(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOneAtendimento(id);
  }

  @RequirePermission('registro-atendimento', 'create')
  @Post('atendimentos')
  @ApiOperation({ summary: 'Criar atendimento' })
  createAtendimento(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.service.createAtendimento(body, user);
  }

  @RequirePermission('registro-atendimento', 'edit')
  @Put('atendimentos/:id')
  @ApiOperation({ summary: 'Atualizar atendimento' })
  updateAtendimento(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: any,
  ) {
    return this.service.updateAtendimento(id, body, user);
  }

  @RequirePermission('registro-atendimento', 'delete')
  @Delete('atendimentos/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover atendimento' })
  removeAtendimento(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.removeAtendimento(id, user);
  }

  // ─── Banco de Horas ────────────────────────────────────────────────────────

  @Get('banco-horas')
  @ApiOperation({ summary: 'Listar lançamentos de banco de horas do tenant' })
  findAllBancoHoras() {
    return this.service.findAllBancoHoras();
  }

  @Get('banco-horas/:id')
  @ApiOperation({ summary: 'Detalhe de lançamento de banco de horas' })
  findOneBancoHoras(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOneBancoHoras(id);
  }

  @RequirePermission(['lancamento-atividades', 'cronometros'], 'create')
  @Post('banco-horas')
  @ApiOperation({ summary: 'Criar lançamento de banco de horas' })
  createBancoHoras(@Body() body: any) {
    return this.service.createBancoHoras(body);
  }

  @RequirePermission(['lancamento-atividades', 'cronometros'], 'edit')
  @Put('banco-horas/:id')
  @ApiOperation({ summary: 'Atualizar lançamento de banco de horas' })
  updateBancoHoras(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: any,
  ) {
    return this.service.updateBancoHoras(id, body);
  }

  @RequirePermission(['lancamento-atividades', 'cronometros'], 'delete')
  @Delete('banco-horas/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover lançamento de banco de horas' })
  removeBancoHoras(@Param('id', ParseIntPipe) id: number) {
    return this.service.removeBancoHoras(id);
  }

  // ─── Cronômetros ───────────────────────────────────────────────────────────

  @Get('cronometros')
  @ApiOperation({ summary: 'Listar cronômetros do tenant' })
  findAllCronometros() {
    return this.service.findAllCronometros();
  }

  @Get('cronometros/:id')
  @ApiOperation({ summary: 'Detalhe de cronômetro' })
  findOneCronometro(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOneCronometro(id);
  }

  @RequirePermission('cronometros', 'create')
  @Post('cronometros')
  @ApiOperation({ summary: 'Criar cronômetro' })
  createCronometro(@Body() body: any) {
    return this.service.createCronometro(body);
  }

  @RequirePermission('cronometros', 'edit')
  @Put('cronometros/:id')
  @ApiOperation({ summary: 'Atualizar cronômetro' })
  updateCronometro(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: any,
  ) {
    return this.service.updateCronometro(id, body);
  }

  @RequirePermission('cronometros', 'delete')
  @Delete('cronometros/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover cronômetro' })
  removeCronometro(@Param('id', ParseIntPipe) id: number) {
    return this.service.removeCronometro(id);
  }

  // ─── Tarefas ───────────────────────────────────────────────────────────────

  @Get('tarefas')
  @ApiOperation({ summary: 'Listar tarefas do tenant' })
  findAllTarefas() {
    return this.service.findAllTarefas();
  }

  @Get('tarefas/:id')
  @ApiOperation({ summary: 'Detalhe de tarefa' })
  findOneTarefa(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOneTarefa(id);
  }

  @RequirePermission(
    [
      'registro-tarefas',
      'tarefas-consulta',
      'quadro-atividades',
      'kanban',
      'agenda',
    ],
    'create',
  )
  @Post('tarefas')
  @ApiOperation({ summary: 'Criar tarefa' })
  createTarefa(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.service.createTarefa(body, user);
  }

  @RequirePermission(
    [
      'registro-tarefas',
      'tarefas-consulta',
      'quadro-atividades',
      'kanban',
      'agenda',
    ],
    'edit',
  )
  @Put('tarefas/:id')
  @ApiOperation({ summary: 'Atualizar tarefa' })
  updateTarefa(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: any,
  ) {
    return this.service.updateTarefa(id, body);
  }

  @RequirePermission(
    [
      'registro-tarefas',
      'tarefas-consulta',
      'quadro-atividades',
      'kanban',
      'agenda',
    ],
    'delete',
  )
  @Delete('tarefas/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover tarefa' })
  removeTarefa(@Param('id', ParseIntPipe) id: number) {
    return this.service.removeTarefa(id);
  }

  // ─── Ocorrências de Tarefas ────────────────────────────────────────────────

  @Get('tarefas/:id/ocorrencias')
  @ApiOperation({ summary: 'Listar ocorrências de uma tarefa' })
  findOcorrencias(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOcorrenciasByTarefa(id);
  }

  @RequirePermission(
    [
      'registro-tarefas',
      'tarefas-consulta',
      'quadro-atividades',
      'kanban',
      'agenda',
    ],
    'edit',
  )
  @Post('tarefas/:id/ocorrencias')
  @ApiOperation({ summary: 'Criar ocorrência para uma tarefa' })
  createOcorrencia(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: any,
  ) {
    return this.service.createOcorrenciaTarefa(id, body);
  }

  @RequirePermission(
    [
      'registro-tarefas',
      'tarefas-consulta',
      'quadro-atividades',
      'kanban',
      'agenda',
    ],
    'edit',
  )
  @Put('tarefas-ocorrencias/:id')
  @ApiOperation({ summary: 'Atualizar ocorrência' })
  updateOcorrencia(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: any,
  ) {
    return this.service.updateOcorrenciaTarefa(id, body);
  }

  @RequirePermission(
    [
      'registro-tarefas',
      'tarefas-consulta',
      'quadro-atividades',
      'kanban',
      'agenda',
    ],
    'delete',
  )
  @Delete('tarefas-ocorrencias/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover ocorrência' })
  removeOcorrencia(@Param('id', ParseIntPipe) id: number) {
    return this.service.removeOcorrenciaTarefa(id);
  }

  // ─── Documentos de Tarefas ─────────────────────────────────────────────────

  @Get('tarefas/:id/documentos')
  @ApiOperation({ summary: 'Listar documentos de uma tarefa' })
  findDocumentos(@Param('id', ParseIntPipe) id: number) {
    return this.service.findDocumentosByTarefa(id);
  }

  @RequirePermission(
    [
      'registro-tarefas',
      'tarefas-consulta',
      'quadro-atividades',
      'kanban',
      'agenda',
    ],
    'edit',
  )
  @Post('tarefas/:id/documentos')
  @ApiOperation({ summary: 'Criar documento para uma tarefa (multipart)' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileInterceptor('arquivo', documentUploadOptions('tarefas')),
  )
  createDocumento(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: any,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.service.createDocumentoTarefa(id, body, file);
  }

  @RequirePermission(
    [
      'registro-tarefas',
      'tarefas-consulta',
      'quadro-atividades',
      'kanban',
      'agenda',
      'docs-digitalizados',
    ],
    'edit',
  )
  @Put('tarefas-documentos/:id')
  @ApiOperation({ summary: 'Atualizar documento de tarefa (multipart)' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileInterceptor('arquivo', documentUploadOptions('tarefas')),
  )
  updateDocumento(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: any,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.service.updateDocumentoTarefa(id, body, file);
  }

  @Get('tarefas-documentos/:id/arquivo')
  @ApiOperation({ summary: 'Baixar o arquivo de um documento de tarefa' })
  async downloadDocumentoTarefa(
    @Param('id', ParseIntPipe) id: number,
    @Res() res: Response,
  ) {
    const doc = await this.service.findOneDocumentoTarefa(id);
    sendUploadedFile(res, resolveUploadedPath('tarefas', doc.arquivoPath), { nome: doc.arquivoNome, inline: true });
  }

  @RequirePermission(
    [
      'registro-tarefas',
      'tarefas-consulta',
      'quadro-atividades',
      'kanban',
      'agenda',
      'docs-digitalizados',
    ],
    'delete',
  )
  @Delete('tarefas-documentos/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover documento de tarefa' })
  removeDocumento(@Param('id', ParseIntPipe) id: number) {
    return this.service.removeDocumentoTarefa(id);
  }

  // ─── Fluxos de Tarefas ─────────────────────────────────────────────────────

  @Get('fluxos-tarefas')
  @ApiOperation({ summary: 'Listar fluxos de tarefas do tenant' })
  findAllFluxosTarefas() {
    return this.service.findAllFluxosTarefas();
  }

  @Get('fluxos-tarefas/:id')
  @ApiOperation({ summary: 'Detalhe de fluxo de tarefa' })
  findOneFluxoTarefa(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOneFluxoTarefa(id);
  }

  @RequirePermission('fluxo-tarefas', 'create')
  @Post('fluxos-tarefas')
  @ApiOperation({ summary: 'Criar fluxo de tarefa' })
  createFluxoTarefa(@Body() body: any) {
    return this.service.createFluxoTarefa(body);
  }

  @RequirePermission('fluxo-tarefas', 'edit')
  @Put('fluxos-tarefas/:id')
  @ApiOperation({ summary: 'Atualizar fluxo de tarefa' })
  updateFluxoTarefa(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: any,
  ) {
    return this.service.updateFluxoTarefa(id, body);
  }

  @RequirePermission('fluxo-tarefas', 'delete')
  @Delete('fluxos-tarefas/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover fluxo de tarefa' })
  removeFluxoTarefa(@Param('id', ParseIntPipe) id: number) {
    return this.service.removeFluxoTarefa(id);
  }

  // ─── Documentos Unificados ────────────────────────────────────────────────

  @Get('documentos/todos')
  @ApiOperation({ summary: 'Listar todos os documentos unificados do tenant' })
  findAllDocumentosUnificados() {
    return this.service.findAllDocumentosUnificados();
  }

  // ─── Documentos Digitalizados ──────────────────────────────────────────────

  @Get('documentos/digitalizados')
  @ApiOperation({ summary: 'Listar documentos digitalizados do tenant' })
  findAllDocDigitalizados() {
    return this.service.findAllDocDigitalizados();
  }

  @Get('documentos/digitalizados/:id')
  @ApiOperation({ summary: 'Detalhe de documento digitalizado' })
  findOneDocDigitalizado(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOneDocDigitalizado(id);
  }

  @RequirePermission('docs-digitalizados', 'create')
  @Post('documentos/digitalizados')
  @ApiOperation({ summary: 'Criar documento digitalizado' })
  createDocDigitalizado(@Body() body: any) {
    return this.service.createDocDigitalizado(body);
  }

  @RequirePermission('docs-digitalizados', 'edit')
  @Put('documentos/digitalizados/:id')
  @ApiOperation({ summary: 'Atualizar documento digitalizado' })
  updateDocDigitalizado(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: any,
  ) {
    return this.service.updateDocDigitalizado(id, body);
  }

  @RequirePermission('docs-digitalizados', 'delete')
  @Delete('documentos/digitalizados/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover documento digitalizado' })
  removeDocDigitalizado(@Param('id', ParseIntPipe) id: number) {
    return this.service.removeDocDigitalizado(id);
  }

  // ─── Documentos Templates ──────────────────────────────────────────────────

  @Get('documentos/templates')
  @ApiOperation({ summary: 'Listar templates de documentos do tenant' })
  findAllDocTemplates() {
    return this.service.findAllDocTemplates();
  }

  @Get('documentos/templates/:id')
  @ApiOperation({ summary: 'Detalhe de template de documento' })
  findOneDocTemplate(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOneDocTemplate(id);
  }

  @RequirePermission('editor-docs', 'create')
  @Post('documentos/templates')
  @ApiOperation({ summary: 'Criar template de documento' })
  createDocTemplate(@Body() body: any) {
    return this.service.createDocTemplate(body);
  }

  @RequirePermission('editor-docs', 'edit')
  @Put('documentos/templates/:id')
  @ApiOperation({ summary: 'Atualizar template de documento' })
  updateDocTemplate(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: any,
  ) {
    return this.service.updateDocTemplate(id, body);
  }

  @RequirePermission('editor-docs', 'delete')
  @Delete('documentos/templates/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover template de documento' })
  removeDocTemplate(@Param('id', ParseIntPipe) id: number) {
    return this.service.removeDocTemplate(id);
  }

  // ─── Documentos Registrados ────────────────────────────────────────────────

  @Get('documentos/registrados')
  @ApiOperation({ summary: 'Listar documentos registrados do tenant' })
  findAllDocRegistrados() {
    return this.service.findAllDocRegistrados();
  }

  @Get('documentos/registrados/:id')
  @ApiOperation({ summary: 'Detalhe de documento registrado' })
  findOneDocRegistrado(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOneDocRegistrado(id);
  }

  @RequirePermission(
    ['docs-registrados', 'geracao-impressao', 'docs-digitalizados'],
    'create',
  )
  @Post('documentos/registrados')
  @ApiOperation({ summary: 'Criar documento registrado' })
  createDocRegistrado(@Body() body: any) {
    return this.service.createDocRegistrado(body);
  }

  @RequirePermission(
    ['docs-registrados', 'geracao-impressao', 'docs-digitalizados'],
    'edit',
  )
  @Put('documentos/registrados/:id')
  @ApiOperation({ summary: 'Atualizar documento registrado' })
  updateDocRegistrado(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: any,
  ) {
    return this.service.updateDocRegistrado(id, body);
  }

  @RequirePermission(
    ['docs-registrados', 'geracao-impressao', 'docs-digitalizados'],
    'delete',
  )
  @Delete('documentos/registrados/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover documento registrado' })
  removeDocRegistrado(@Param('id', ParseIntPipe) id: number) {
    return this.service.removeDocRegistrado(id);
  }

  // ─── Configurações de Folha ───────────────────────────────────────────────

  @Get('documentos/folhas')
  @ApiOperation({ summary: 'Listar configurações de folha do tenant' })
  findAllConfFolhas() {
    return this.service.findAllConfFolhas();
  }

  @Get('documentos/folhas/:id')
  @ApiOperation({ summary: 'Detalhe de configuração de folha' })
  findOneConfFolha(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOneConfFolha(id);
  }

  @RequirePermission('conf-folha', 'create')
  @Post('documentos/folhas')
  @ApiOperation({ summary: 'Criar configuração de folha' })
  createConfFolha(@Body() body: any) {
    return this.service.createConfFolha(body);
  }

  @RequirePermission('conf-folha', 'edit')
  @Put('documentos/folhas/:id')
  @ApiOperation({ summary: 'Atualizar configuração de folha' })
  updateConfFolha(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: any,
  ) {
    return this.service.updateConfFolha(id, body);
  }

  @RequirePermission('conf-folha', 'delete')
  @Delete('documentos/folhas/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover configuração de folha' })
  removeConfFolha(@Param('id', ParseIntPipe) id: number) {
    return this.service.removeConfFolha(id);
  }

  // ─── Upload de Arquivo ─────────────────────────────────────────────────────

  @RequirePermission(['docs-digitalizados', 'docs-registrados'], 'create')
  @Post('documentos/upload')
  @ApiOperation({ summary: 'Upload de arquivo para documentos digitalizados' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileInterceptor('file', documentUploadOptions('digitalizados')),
  )
  uploadFile(@UploadedFile() file: Express.Multer.File) {
    if (!file) throw new BadRequestException('Selecione um arquivo');
    // Devolve só o nome gerado pelo servidor (nunca o caminho no disco).
    return {
      path: file.filename,
      originalName: file.originalname,
    };
  }

  @Get('documentos/digitalizados/:id/arquivo')
  @ApiOperation({ summary: 'Baixar o arquivo de um documento digitalizado' })
  async downloadDocDigitalizado(
    @Param('id', ParseIntPipe) id: number,
    @Res() res: Response,
  ) {
    const doc = await this.service.findOneDocDigitalizado(id);
    sendUploadedFile(res, resolveUploadedPath('digitalizados', (doc as any).arquivoPath), {
      nome: (doc as any).arquivoNome,
      inline: true,
    });
  }
}
