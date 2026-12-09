import {
  Controller, Get, Post, Put, Patch, Delete,
  Body, Param, Query, Res, UseInterceptors, UploadedFile,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiConsumes } from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { mkdirSync } from 'fs';
import { createReadStream } from 'fs';
import type { Response } from 'express';
import { PessoasService } from './pessoas.service';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { NoModuleRequired } from '../auth/decorators/require-module.decorator';
import { RequireMaster } from '../auth/decorators/require-master.decorator';

@ApiTags('Pessoas')
@ApiBearerAuth()
@NoModuleRequired()
@Controller({ path: 'pessoas', version: '1' })
export class PessoasController {
  constructor(private readonly service: PessoasService) {}

  @Get()
  @ApiOperation({ summary: 'Listar pessoas' })
  findAll(@CurrentUser() user: JwtPayload, @Query() query: Record<string, string>) {
    return this.service.findAll(user, query);
  }

  @Get('count')
  @ApiOperation({ summary: 'Quantidade de pessoas ativas' })
  count(@CurrentUser() user: JwtPayload) {
    return this.service.count(user);
  }

  @Get('stats')
  @ApiOperation({ summary: 'Estatísticas de pessoas por tipo' })
  stats(@CurrentUser() user: JwtPayload) {
    return this.service.stats(user);
  }

  @Get('modulos-stats')
  @RequireMaster()
  @ApiOperation({ summary: 'Estatísticas de módulos contratados' })
  modulosStats() {
    return this.service.modulosStats();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detalhe da pessoa' })
  findOne(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.service.findOne(+id, user);
  }

  @Post()
  @ApiOperation({ summary: 'Cadastrar pessoa' })
  create(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.service.create(user, body);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Atualizar pessoa' })
  update(@Param('id') id: string, @CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.service.update(+id, user, body);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Desativar pessoa (soft delete)' })
  remove(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.service.remove(+id, user);
  }

  @Patch(':id/reativar')
  @ApiOperation({ summary: 'Reativar pessoa desativada' })
  reactivate(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.service.reactivate(+id, user);
  }

  // ─── Grupos ───────────────────────────────────────────────────────────────

  @Get(':id/grupos')
  @ApiOperation({ summary: 'Listar grupos da pessoa' })
  listGrupos(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.service.listGrupos(+id, user);
  }

  @Post(':id/grupos/:grupoId')
  @ApiOperation({ summary: 'Adicionar pessoa a um grupo' })
  addGrupo(@Param('id') id: string, @Param('grupoId') grupoId: string, @CurrentUser() user: JwtPayload) {
    return this.service.addGrupo(+id, +grupoId, user);
  }

  @Delete(':id/grupos/:grupoId')
  @ApiOperation({ summary: 'Remover pessoa de um grupo' })
  removeGrupo(@Param('id') id: string, @Param('grupoId') grupoId: string, @CurrentUser() user: JwtPayload) {
    return this.service.removeGrupo(+id, +grupoId, user);
  }

  // ─── Documentos ───────────────────────────────────────────────────────────

  @Get(':id/documentos')
  @ApiOperation({ summary: 'Listar documentos da pessoa' })
  listDocumentos(@Param('id') id: string, @CurrentUser() user: JwtPayload, @Query('categoria') categoria?: string) {
    return this.service.listDocumentos(+id, user, categoria);
  }

  @Post(':id/documentos')
  @ApiOperation({ summary: 'Adicionar documento à pessoa' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('arquivo', {
    storage: diskStorage({
      destination: (req, file, cb) => {
        const dir = './uploads/documentos';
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
  addDocumento(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
    @Body() body: any,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.service.addDocumento(+id, user, body, file);
  }

  @Patch(':id/documentos/:docId')
  @ApiOperation({ summary: 'Editar documento da pessoa' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('arquivo', {
    storage: diskStorage({
      destination: (req, file, cb) => {
        const dir = './uploads/documentos';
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
  updateDocumento(
    @Param('id') id: string,
    @Param('docId') docId: string,
    @CurrentUser() user: JwtPayload,
    @Body() body: any,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.service.updateDocumento(+id, +docId, user, body, file);
  }

  @Delete(':id/documentos/:docId')
  @ApiOperation({ summary: 'Remover documento da pessoa' })
  removeDocumento(
    @Param('id') id: string,
    @Param('docId') docId: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.removeDocumento(+id, +docId, user);
  }

  @Get(':id/documentos/:docId/arquivo')
  @ApiOperation({ summary: 'Download do arquivo do documento' })
  async downloadArquivo(
    @Param('id') id: string,
    @Param('docId') docId: string,
    @CurrentUser() user: JwtPayload,
    @Res() res: Response,
  ) {
    const { path, mime, nome } = await this.service.getArquivoDocumento(+id, +docId, user);
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(nome || 'arquivo')}"`);
    res.setHeader('Content-Type', mime || 'application/octet-stream');
    createReadStream(path).pipe(res);
  }

  // ─── Contatos ─────────────────────────────────────────────────────────────

  @Get(':id/contatos')
  @ApiOperation({ summary: 'Listar contatos da pessoa' })
  listContatos(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.service.listContatos(+id, user);
  }

  @Post(':id/contatos')
  @ApiOperation({ summary: 'Adicionar contato à pessoa' })
  addContato(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
    @Body() body: any,
  ) {
    return this.service.addContato(+id, user, body);
  }

  @Put(':id/contatos/:contatoId')
  @ApiOperation({ summary: 'Atualizar contato da pessoa' })
  updateContato(
    @Param('id') id: string,
    @Param('contatoId') contatoId: string,
    @CurrentUser() user: JwtPayload,
    @Body() body: any,
  ) {
    return this.service.updateContato(+id, +contatoId, user, body);
  }

  @Delete(':id/contatos/:contatoId')
  @ApiOperation({ summary: 'Remover contato da pessoa' })
  removeContato(
    @Param('id') id: string,
    @Param('contatoId') contatoId: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.removeContato(+id, +contatoId, user);
  }

  // ─── Contrato / Módulos ────────────────────────────────────────────────────

  @Get(':id/contrato')
  @RequireMaster()
  @ApiOperation({ summary: 'Obter configuração de contrato/módulos do cliente' })
  getContrato(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.service.getContrato(+id, user);
  }

  @Post(':id/contrato')
  @RequireMaster()
  @ApiOperation({ summary: 'Salvar configuração de contrato/módulos do cliente' })
  saveContrato(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
    @Body() body: any,
  ) {
    return this.service.saveContrato(+id, user, body);
  }

  @Get('modulos-exclusivos/list')
  @RequireMaster()
  @ApiOperation({ summary: 'Listar todos os módulos exclusivos' })
  listModulosExclusivos() {
    return this.service.listModulosExclusivos();
  }

  @Post('modulos-exclusivos')
  @RequireMaster()
  @ApiOperation({ summary: 'Criar módulo exclusivo' })
  createModuloExclusivo(@Body() body: { nome: string; descricao?: string }) {
    return this.service.createModuloExclusivo(body);
  }

  @Delete('modulos-exclusivos/:id')
  @RequireMaster()
  @ApiOperation({ summary: 'Remover módulo exclusivo' })
  deleteModuloExclusivo(@Param('id') id: string) {
    return this.service.deleteModuloExclusivo(+id);
  }

  @Post(':id/boas-vindas')
  @RequireMaster()
  @ApiOperation({ summary: 'Enviar e-mail de boas-vindas ao cliente' })
  sendBoasVindas(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.service.sendBoasVindas(+id, user);
  }
}
