/*
 * AdministrativoController — endpoints REST para todos os recursos do módulo Administrativo.
 * Todas as rotas exigem autenticação JWT (guard global).
 * Filtro de tenant aplicado automaticamente pelo service.
 * Prefixo base: /v1/administrativo
 */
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
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiConsumes } from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname, join } from 'path';
import { existsSync, mkdirSync } from 'fs';
import { AdministrativoService } from './administrativo.service';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { RequireModule } from '../auth/decorators/require-module.decorator';

const UPLOADS_DIR = join(__dirname, '..', '..', 'assets', 'uploads');

@ApiTags('Administrativo')
@ApiBearerAuth()
@RequireModule('administrativo')
@Controller({ path: 'administrativo', version: '1' })
export class AdministrativoController {
  constructor(private readonly service: AdministrativoService) {}

  // ─── Agendas de Atendimento ────────────────────────────────────────────────

  @Get('agendas-atendimento')
  @ApiOperation({ summary: 'Listar agendas de atendimento do tenant' })
  findAllAgendasAtendimento(@CurrentUser() user: JwtPayload) {
    return this.service.findAllAgendasAtendimento(user);
  }

  @Get('agendas-atendimento/:id')
  @ApiOperation({ summary: 'Detalhe de agenda de atendimento' })
  findOneAgendaAtendimento(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.findOneAgendaAtendimento(id, user);
  }

  @Post('agendas-atendimento')
  @ApiOperation({ summary: 'Criar agenda de atendimento' })
  createAgendaAtendimento(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.service.createAgendaAtendimento(body, user);
  }

  @Put('agendas-atendimento/:id')
  @ApiOperation({ summary: 'Atualizar agenda de atendimento' })
  updateAgendaAtendimento(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: any,
  ) {
    return this.service.updateAgendaAtendimento(id, body, user);
  }

  @Delete('agendas-atendimento/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover agenda de atendimento' })
  removeAgendaAtendimento(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.removeAgendaAtendimento(id, user);
  }

  @Post('agendas-atendimento/:id/whatsapp')
  @ApiOperation({ summary: 'Enviar confirmação de atendimento ao cliente via WhatsApp' })
  sendWhatsappAgendaAtendimento(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.sendWhatsappAgendaAtendimento(id, user);
  }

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
  findAllAgendaGeral(@CurrentUser() user: JwtPayload) {
    return this.service.findAllAgendaGeral(user);
  }

  @Get('agenda-geral/:id')
  @ApiOperation({ summary: 'Detalhe de item da agenda geral' })
  findOneAgendaGeral(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.findOneAgendaGeral(id, user);
  }

  @Post('agenda-geral')
  @ApiOperation({ summary: 'Criar item na agenda geral' })
  createAgendaGeral(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.service.createAgendaGeral(body, user);
  }

  @Put('agenda-geral/:id')
  @ApiOperation({ summary: 'Atualizar item da agenda geral' })
  updateAgendaGeral(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: any,
  ) {
    return this.service.updateAgendaGeral(id, body, user);
  }

  @Delete('agenda-geral/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover item da agenda geral' })
  removeAgendaGeral(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.removeAgendaGeral(id, user);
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

  @Post('eventos')
  @ApiOperation({ summary: 'Criar evento' })
  createEvento(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.service.createEvento(body, user);
  }

  @Put('eventos/:id')
  @ApiOperation({ summary: 'Atualizar evento' })
  updateEvento(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: any,
  ) {
    return this.service.updateEvento(id, body, user);
  }

  @Delete('eventos/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover evento' })
  removeEvento(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.removeEvento(id, user);
  }

  // ─── Atendimentos ──────────────────────────────────────────────────────────

  @Get('atendimentos')
  @ApiOperation({ summary: 'Listar atendimentos do tenant' })
  findAllAtendimentos(@CurrentUser() user: JwtPayload, @Query('pessoaId') pessoaId?: string, @Query('modulo') modulo?: string) {
    return this.service.findAllAtendimentos(user, pessoaId ? Number(pessoaId) : undefined, modulo);
  }

  @Get('atendimentos/:id')
  @ApiOperation({ summary: 'Detalhe de atendimento' })
  findOneAtendimento(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.findOneAtendimento(id, user);
  }

  @Post('atendimentos')
  @ApiOperation({ summary: 'Criar atendimento' })
  createAtendimento(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.service.createAtendimento(body, user);
  }

  @Put('atendimentos/:id')
  @ApiOperation({ summary: 'Atualizar atendimento' })
  updateAtendimento(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: any,
  ) {
    return this.service.updateAtendimento(id, body, user);
  }

  @Delete('atendimentos/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover atendimento' })
  removeAtendimento(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.removeAtendimento(id, user);
  }

  // ─── Banco de Horas ────────────────────────────────────────────────────────

  @Get('banco-horas')
  @ApiOperation({ summary: 'Listar lançamentos de banco de horas do tenant' })
  findAllBancoHoras(@CurrentUser() user: JwtPayload) {
    return this.service.findAllBancoHoras(user);
  }

  @Get('banco-horas/:id')
  @ApiOperation({ summary: 'Detalhe de lançamento de banco de horas' })
  findOneBancoHoras(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.findOneBancoHoras(id, user);
  }

  @Post('banco-horas')
  @ApiOperation({ summary: 'Criar lançamento de banco de horas' })
  createBancoHoras(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.service.createBancoHoras(body, user);
  }

  @Put('banco-horas/:id')
  @ApiOperation({ summary: 'Atualizar lançamento de banco de horas' })
  updateBancoHoras(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: any,
  ) {
    return this.service.updateBancoHoras(id, body, user);
  }

  @Delete('banco-horas/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover lançamento de banco de horas' })
  removeBancoHoras(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.removeBancoHoras(id, user);
  }

  // ─── Cronômetros ───────────────────────────────────────────────────────────

  @Get('cronometros')
  @ApiOperation({ summary: 'Listar cronômetros do tenant' })
  findAllCronometros(@CurrentUser() user: JwtPayload) {
    return this.service.findAllCronometros(user);
  }

  @Get('cronometros/:id')
  @ApiOperation({ summary: 'Detalhe de cronômetro' })
  findOneCronometro(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.findOneCronometro(id, user);
  }

  @Post('cronometros')
  @ApiOperation({ summary: 'Criar cronômetro' })
  createCronometro(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.service.createCronometro(body, user);
  }

  @Put('cronometros/:id')
  @ApiOperation({ summary: 'Atualizar cronômetro' })
  updateCronometro(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: any,
  ) {
    return this.service.updateCronometro(id, body, user);
  }

  @Delete('cronometros/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover cronômetro' })
  removeCronometro(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.removeCronometro(id, user);
  }

  // ─── Tarefas ───────────────────────────────────────────────────────────────

  @Get('tarefas')
  @ApiOperation({ summary: 'Listar tarefas do tenant' })
  findAllTarefas(@CurrentUser() user: JwtPayload) {
    return this.service.findAllTarefas(user);
  }

  @Get('tarefas/:id')
  @ApiOperation({ summary: 'Detalhe de tarefa' })
  findOneTarefa(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.findOneTarefa(id, user);
  }

  @Post('tarefas')
  @ApiOperation({ summary: 'Criar tarefa' })
  createTarefa(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.service.createTarefa(body, user);
  }

  @Put('tarefas/:id')
  @ApiOperation({ summary: 'Atualizar tarefa' })
  updateTarefa(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: any,
  ) {
    return this.service.updateTarefa(id, body, user);
  }

  @Delete('tarefas/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover tarefa' })
  removeTarefa(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.removeTarefa(id, user);
  }

  // ─── Ocorrências de Tarefas ────────────────────────────────────────────────

  @Get('tarefas/:id/ocorrencias')
  @ApiOperation({ summary: 'Listar ocorrências de uma tarefa' })
  findOcorrencias(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.findOcorrenciasByTarefa(id, user);
  }

  @Post('tarefas/:id/ocorrencias')
  @ApiOperation({ summary: 'Criar ocorrência para uma tarefa' })
  createOcorrencia(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: any,
  ) {
    return this.service.createOcorrenciaTarefa(id, body, user);
  }

  @Put('tarefas-ocorrencias/:id')
  @ApiOperation({ summary: 'Atualizar ocorrência' })
  updateOcorrencia(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: any,
  ) {
    return this.service.updateOcorrenciaTarefa(id, body, user);
  }

  @Delete('tarefas-ocorrencias/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover ocorrência' })
  removeOcorrencia(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.removeOcorrenciaTarefa(id, user);
  }

  // ─── Documentos de Tarefas ─────────────────────────────────────────────────

  @Get('tarefas/:id/documentos')
  @ApiOperation({ summary: 'Listar documentos de uma tarefa' })
  findDocumentos(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.findDocumentosByTarefa(id, user);
  }

  @Post('tarefas/:id/documentos')
  @ApiOperation({ summary: 'Criar documento para uma tarefa (multipart)' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileInterceptor('arquivo', {
      storage: diskStorage({
        destination: (_req, _file, cb) => {
          const dir = join(process.cwd(), 'uploads', 'tarefas');
          if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
          cb(null, dir);
        },
        filename: (_req, file, cb) => {
          const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
          cb(null, `${unique}${extname(file.originalname)}`);
        },
      }),
    }),
  )
  createDocumento(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: any,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.service.createDocumentoTarefa(id, body, file, user);
  }

  @Put('tarefas-documentos/:id')
  @ApiOperation({ summary: 'Atualizar documento de tarefa (multipart)' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileInterceptor('arquivo', {
      storage: diskStorage({
        destination: (_req, _file, cb) => {
          const dir = join(process.cwd(), 'uploads', 'tarefas');
          if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
          cb(null, dir);
        },
        filename: (_req, file, cb) => {
          const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
          cb(null, `${unique}${extname(file.originalname)}`);
        },
      }),
    }),
  )
  updateDocumento(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: any,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.service.updateDocumentoTarefa(id, body, file, user);
  }

  @Delete('tarefas-documentos/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover documento de tarefa' })
  removeDocumento(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.removeDocumentoTarefa(id, user);
  }

  // ─── Fluxos de Tarefas ─────────────────────────────────────────────────────

  @Get('fluxos-tarefas')
  @ApiOperation({ summary: 'Listar fluxos de tarefas do tenant' })
  findAllFluxosTarefas(@CurrentUser() user: JwtPayload) {
    return this.service.findAllFluxosTarefas(user);
  }

  @Get('fluxos-tarefas/:id')
  @ApiOperation({ summary: 'Detalhe de fluxo de tarefa' })
  findOneFluxoTarefa(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.findOneFluxoTarefa(id, user);
  }

  @Post('fluxos-tarefas')
  @ApiOperation({ summary: 'Criar fluxo de tarefa' })
  createFluxoTarefa(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.service.createFluxoTarefa(body, user);
  }

  @Put('fluxos-tarefas/:id')
  @ApiOperation({ summary: 'Atualizar fluxo de tarefa' })
  updateFluxoTarefa(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: any,
  ) {
    return this.service.updateFluxoTarefa(id, body, user);
  }

  @Delete('fluxos-tarefas/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover fluxo de tarefa' })
  removeFluxoTarefa(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.removeFluxoTarefa(id, user);
  }

  // ─── Documentos Unificados ────────────────────────────────────────────────

  @Get('documentos/todos')
  @ApiOperation({ summary: 'Listar todos os documentos unificados do tenant' })
  findAllDocumentosUnificados(@CurrentUser() user: JwtPayload) {
    return this.service.findAllDocumentosUnificados(user);
  }

  // ─── Documentos Digitalizados ──────────────────────────────────────────────

  @Get('documentos/digitalizados')
  @ApiOperation({ summary: 'Listar documentos digitalizados do tenant' })
  findAllDocDigitalizados(@CurrentUser() user: JwtPayload) {
    return this.service.findAllDocDigitalizados(user);
  }

  @Get('documentos/digitalizados/:id')
  @ApiOperation({ summary: 'Detalhe de documento digitalizado' })
  findOneDocDigitalizado(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.findOneDocDigitalizado(id, user);
  }

  @Post('documentos/digitalizados')
  @ApiOperation({ summary: 'Criar documento digitalizado' })
  createDocDigitalizado(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.service.createDocDigitalizado(body, user);
  }

  @Put('documentos/digitalizados/:id')
  @ApiOperation({ summary: 'Atualizar documento digitalizado' })
  updateDocDigitalizado(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: any,
  ) {
    return this.service.updateDocDigitalizado(id, body, user);
  }

  @Delete('documentos/digitalizados/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover documento digitalizado' })
  removeDocDigitalizado(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.removeDocDigitalizado(id, user);
  }

  // ─── Documentos Templates ──────────────────────────────────────────────────

  @Get('documentos/templates')
  @ApiOperation({ summary: 'Listar templates de documentos do tenant' })
  findAllDocTemplates(@CurrentUser() user: JwtPayload) {
    return this.service.findAllDocTemplates(user);
  }

  @Get('documentos/templates/:id')
  @ApiOperation({ summary: 'Detalhe de template de documento' })
  findOneDocTemplate(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.findOneDocTemplate(id, user);
  }

  @Post('documentos/templates')
  @ApiOperation({ summary: 'Criar template de documento' })
  createDocTemplate(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.service.createDocTemplate(body, user);
  }

  @Put('documentos/templates/:id')
  @ApiOperation({ summary: 'Atualizar template de documento' })
  updateDocTemplate(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: any,
  ) {
    return this.service.updateDocTemplate(id, body, user);
  }

  @Delete('documentos/templates/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover template de documento' })
  removeDocTemplate(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.removeDocTemplate(id, user);
  }

  // ─── Documentos Registrados ────────────────────────────────────────────────

  @Get('documentos/registrados')
  @ApiOperation({ summary: 'Listar documentos registrados do tenant' })
  findAllDocRegistrados(@CurrentUser() user: JwtPayload) {
    return this.service.findAllDocRegistrados(user);
  }

  @Get('documentos/registrados/:id')
  @ApiOperation({ summary: 'Detalhe de documento registrado' })
  findOneDocRegistrado(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.findOneDocRegistrado(id, user);
  }

  @Post('documentos/registrados')
  @ApiOperation({ summary: 'Criar documento registrado' })
  createDocRegistrado(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.service.createDocRegistrado(body, user);
  }

  @Put('documentos/registrados/:id')
  @ApiOperation({ summary: 'Atualizar documento registrado' })
  updateDocRegistrado(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: any,
  ) {
    return this.service.updateDocRegistrado(id, body, user);
  }

  @Delete('documentos/registrados/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover documento registrado' })
  removeDocRegistrado(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.removeDocRegistrado(id, user);
  }

  // ─── Configurações de Folha ───────────────────────────────────────────────

  @Get('documentos/folhas')
  @ApiOperation({ summary: 'Listar configurações de folha do tenant' })
  findAllConfFolhas(@CurrentUser() user: JwtPayload) {
    return this.service.findAllConfFolhas(user);
  }

  @Get('documentos/folhas/:id')
  @ApiOperation({ summary: 'Detalhe de configuração de folha' })
  findOneConfFolha(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.findOneConfFolha(id, user);
  }

  @Post('documentos/folhas')
  @ApiOperation({ summary: 'Criar configuração de folha' })
  createConfFolha(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.service.createConfFolha(body, user);
  }

  @Put('documentos/folhas/:id')
  @ApiOperation({ summary: 'Atualizar configuração de folha' })
  updateConfFolha(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: any,
  ) {
    return this.service.updateConfFolha(id, body, user);
  }

  @Delete('documentos/folhas/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover configuração de folha' })
  removeConfFolha(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.removeConfFolha(id, user);
  }

  // ─── Upload de Arquivo ─────────────────────────────────────────────────────

  @Post('documentos/upload')
  @ApiOperation({ summary: 'Upload de arquivo para documentos digitalizados' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: (_req, _file, cb) => {
          if (!existsSync(UPLOADS_DIR)) {
            mkdirSync(UPLOADS_DIR, { recursive: true });
          }
          cb(null, UPLOADS_DIR);
        },
        filename: (_req, file, cb) => {
          const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
          const ext = extname(file.originalname);
          cb(null, `${uniqueSuffix}${ext}`);
        },
      }),
    }),
  )
  uploadFile(@UploadedFile() file: Express.Multer.File) {
    return {
      path: file.path,
      originalName: file.originalname,
    };
  }
}
