import { documentUploadOptions, resolveUploadedPath, sendUploadedFile } from 'src/common/upload';
import {
  Controller, Get, Post, Put, Patch, Delete,
  Body, Param, Query, Res, UseInterceptors, UploadedFile,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiConsumes } from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { PessoasService } from './pessoas.service';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { NoModuleRequired } from '../auth/decorators/require-module.decorator';
import { RequireMaster } from '../auth/decorators/require-master.decorator';
import { RequirePermission } from 'src/modules/auth/decorators/require-permission.decorator';

@ApiTags('Pessoas')
@ApiBearerAuth()
@NoModuleRequired()
@Controller({ path: 'pessoas', version: '1' })
export class PessoasController {
  constructor(private readonly service: PessoasService) {}

  @Get()
  @ApiOperation({ summary: 'Listar pessoas' })
  findAll(@Query() query: Record<string, string>) {
    return this.service.findAll(query);
  }

  @Get('count')
  @ApiOperation({ summary: 'Quantidade de pessoas ativas' })
  count() {
    return this.service.count();
  }

  @Get('stats')
  @ApiOperation({ summary: 'Estatísticas de pessoas por tipo' })
  stats() {
    return this.service.stats();
  }

  @Get('modulos-stats')
  @RequireMaster()
  @ApiOperation({ summary: 'Estatísticas de módulos contratados' })
  modulosStats() {
    return this.service.modulosStats();
  }

  @Get('verificar-documento')
  @ApiOperation({ summary: 'Verifica se o CPF/CNPJ já está cadastrado para outra pessoa do cliente' })
  verificarDocumento(
    @Query('cpfCnpj') cpfCnpj: string,
    @Query('ignorarId') ignorarId?: string,
  ) {
    const id = ignorarId ? parseInt(ignorarId, 10) : undefined;
    return this.service.verificarDocumento(cpfCnpj ?? '', Number.isFinite(id) ? id : undefined);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detalhe da pessoa' })
  findOne(@Param('id') id: string) {
    return this.service.findOne(+id);
  }

  @RequirePermission(
    [
      'pessoas',
      'registro-atendimento',
      'cobranca-registros',
      'devedores-cadastro',
    ],
    'create',
  )
  @Post()
  @ApiOperation({ summary: 'Cadastrar pessoa' })
  create(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.service.create(user, body);
  }

  @RequirePermission(
    [
      'pessoas',
      'registro-atendimento',
      'cobranca-registros',
      'devedores-cadastro',
    ],
    'edit',
  )
  @Put(':id')
  @ApiOperation({ summary: 'Atualizar pessoa' })
  update(@Param('id') id: string, @Body() body: any) {
    return this.service.update(+id, body);
  }

  @RequirePermission(
    [
      'pessoas',
      'registro-atendimento',
      'cobranca-registros',
      'devedores-cadastro',
    ],
    'delete',
  )
  @Delete(':id')
  @ApiOperation({ summary: 'Desativar pessoa (soft delete)' })
  remove(@Param('id') id: string) {
    return this.service.remove(+id);
  }

  @RequirePermission('pessoas', 'edit')
  @Patch(':id/reativar')
  @ApiOperation({ summary: 'Reativar pessoa desativada' })
  reactivate(@Param('id') id: string) {
    return this.service.reactivate(+id);
  }

  // ─── Grupos ───────────────────────────────────────────────────────────────

  @Get(':id/grupos')
  @ApiOperation({ summary: 'Listar grupos da pessoa' })
  listGrupos(@Param('id') id: string) {
    return this.service.listGrupos(+id);
  }

  @RequirePermission(
    [
      'pessoas',
      'registro-atendimento',
      'cobranca-registros',
      'devedores-cadastro',
    ],
    'edit',
  )
  @Post(':id/grupos/:grupoId')
  @ApiOperation({ summary: 'Adicionar pessoa a um grupo' })
  addGrupo(@Param('id') id: string, @Param('grupoId') grupoId: string) {
    return this.service.addGrupo(+id, +grupoId);
  }

  @RequirePermission(
    [
      'pessoas',
      'registro-atendimento',
      'cobranca-registros',
      'devedores-cadastro',
    ],
    'edit',
  )
  @Delete(':id/grupos/:grupoId')
  @ApiOperation({ summary: 'Remover pessoa de um grupo' })
  removeGrupo(@Param('id') id: string, @Param('grupoId') grupoId: string) {
    return this.service.removeGrupo(+id, +grupoId);
  }

  // ─── Documentos ───────────────────────────────────────────────────────────

  @Get(':id/documentos')
  @ApiOperation({ summary: 'Listar documentos da pessoa' })
  listDocumentos(@Param('id') id: string, @Query('categoria') categoria?: string) {
    return this.service.listDocumentos(+id, categoria);
  }

  @RequirePermission(
    [
      'pessoas',
      'registro-atendimento',
      'cobranca-registros',
      'devedores-cadastro',
    ],
    'edit',
  )
  @Post(':id/documentos')
  @ApiOperation({ summary: 'Adicionar documento à pessoa' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('arquivo', documentUploadOptions('documentos')))
  addDocumento(
    @Param('id') id: string,
    @Body() body: any,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.service.addDocumento(+id, body, file);
  }

  @RequirePermission(
    [
      'pessoas',
      'registro-atendimento',
      'cobranca-registros',
      'devedores-cadastro',
    ],
    'edit',
  )
  @Patch(':id/documentos/:docId')
  @ApiOperation({ summary: 'Editar documento da pessoa' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('arquivo', documentUploadOptions('documentos')))
  updateDocumento(
    @Param('id') id: string,
    @Param('docId') docId: string,
    @Body() body: any,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.service.updateDocumento(+id, +docId, body, file);
  }

  @RequirePermission(
    [
      'pessoas',
      'registro-atendimento',
      'cobranca-registros',
      'devedores-cadastro',
    ],
    'edit',
  )
  @Delete(':id/documentos/:docId')
  @ApiOperation({ summary: 'Remover documento da pessoa' })
  removeDocumento(
    @Param('id') id: string,
    @Param('docId') docId: string
  ) {
    return this.service.removeDocumento(+id, +docId);
  }

  @Get(':id/documentos/:docId/arquivo')
  @ApiOperation({ summary: 'Download do arquivo do documento' })
  async downloadArquivo(
    @Param('id') id: string,
    @Param('docId') docId: string,
    @Res() res: Response,
  ) {
    const { path, mime, nome } = await this.service.getArquivoDocumento(+id, +docId);
    sendUploadedFile(res, resolveUploadedPath('documentos', path), { nome, mime });
  }

  // ─── Contatos ─────────────────────────────────────────────────────────────

  @Get(':id/contatos')
  @ApiOperation({ summary: 'Listar contatos da pessoa' })
  listContatos(@Param('id') id: string) {
    return this.service.listContatos(+id);
  }

  @RequirePermission('pessoas', 'edit')
  @Post(':id/contatos')
  @ApiOperation({ summary: 'Adicionar contato à pessoa' })
  addContato(
    @Param('id') id: string,
    @Body() body: any,
  ) {
    return this.service.addContato(+id, body);
  }

  @RequirePermission('pessoas', 'edit')
  @Put(':id/contatos/:contatoId')
  @ApiOperation({ summary: 'Atualizar contato da pessoa' })
  updateContato(
    @Param('id') id: string,
    @Param('contatoId') contatoId: string,
    @Body() body: any,
  ) {
    return this.service.updateContato(+id, +contatoId, body);
  }

  @RequirePermission('pessoas', 'edit')
  @Delete(':id/contatos/:contatoId')
  @ApiOperation({ summary: 'Remover contato da pessoa' })
  removeContato(
    @Param('id') id: string,
    @Param('contatoId') contatoId: string
  ) {
    return this.service.removeContato(+id, +contatoId);
  }

  // ─── Contrato / Módulos ────────────────────────────────────────────────────

  @Get(':id/contrato')
  @RequireMaster()
  @ApiOperation({ summary: 'Obter configuração de contrato/módulos do cliente' })
  getContrato(@Param('id') id: string) {
    return this.service.getContrato(+id);
  }

  @Post(':id/contrato')
  @RequireMaster()
  @ApiOperation({ summary: 'Salvar configuração de contrato/módulos do cliente' })
  saveContrato(
    @Param('id') id: string,
    @Body() body: any,
  ) {
    return this.service.saveContrato(+id, body);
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
  sendBoasVindas(@Param('id') id: string) {
    return this.service.sendBoasVindas(+id);
  }
}
