import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { GestaoCobrancaService } from './gestao-cobranca.service';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { RequireModule } from '../auth/decorators/require-module.decorator';

@ApiTags('Gestão de Cobrança')
@ApiBearerAuth()
@RequireModule('financeiro')
@Controller({ path: 'gestao-cobranca/unidades', version: '1' })
export class GestaoCobrancaController {
  constructor(private readonly service: GestaoCobrancaService) {}

  @Get()
  @ApiOperation({ summary: 'Listar unidades de cobrança do tenant' })
  findAll(@CurrentUser() user: JwtPayload, @Query('clienteId') clienteId?: string) {
    return this.service.findAllUnidades(user, clienteId ? Number(clienteId) : undefined);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detalhe de uma unidade de cobrança' })
  findOne(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.findOneUnidade(id, user);
  }

  @Post()
  @ApiOperation({ summary: 'Criar unidade de cobrança' })
  create(@CurrentUser() user: JwtPayload, @Body() body: Record<string, unknown>) {
    return this.service.createUnidade(body, user);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Atualizar unidade de cobrança' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.updateUnidade(id, body, user);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Remover unidade de cobrança (soft delete)' })
  remove(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.removeUnidade(id, user);
  }

  @Get(':id/contatos')
  @ApiOperation({ summary: 'Listar contatos de uma unidade de cobrança' })
  findContatos(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.findContatos(id, user);
  }

  @Post(':id/contatos')
  @ApiOperation({ summary: 'Criar contato para uma unidade de cobrança' })
  createContato(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.createContato(id, body, user);
  }

  @Put(':id/contatos/:contatoId')
  @ApiOperation({ summary: 'Atualizar contato de uma unidade de cobrança' })
  updateContato(
    @Param('id', ParseIntPipe) id: number,
    @Param('contatoId', ParseIntPipe) contatoId: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.updateContato(id, contatoId, body, user);
  }

  @Delete(':id/contatos/:contatoId')
  @ApiOperation({ summary: 'Remover contato de uma unidade de cobrança' })
  removeContato(
    @Param('id', ParseIntPipe) id: number,
    @Param('contatoId', ParseIntPipe) contatoId: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.removeContato(id, contatoId, user);
  }
}
