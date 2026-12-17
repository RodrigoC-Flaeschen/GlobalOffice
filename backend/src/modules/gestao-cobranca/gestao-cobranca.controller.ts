import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { GestaoCobrancaService } from './gestao-cobranca.service';
import { RequireModule, RequireFeature } from '../auth/decorators/require-module.decorator';
import { RequirePermission } from 'src/modules/auth/decorators/require-permission.decorator';

@ApiTags('Gestão de Cobrança')
@ApiBearerAuth()
@RequireModule('financeiro')
@RequireFeature('gestao-cobranca')
@Controller({ path: 'gestao-cobranca/unidades', version: '1' })
export class GestaoCobrancaController {
  constructor(private readonly service: GestaoCobrancaService) {}

  @Get()
  @ApiOperation({ summary: 'Listar unidades de cobrança do tenant' })
  findAll(@Query('clienteId') clienteId?: string) {
    return this.service.findAllUnidades(clienteId ? Number(clienteId) : undefined);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detalhe de uma unidade de cobrança' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOneUnidade(id);
  }

  @RequirePermission('cobranca-unidades', 'create')
  @Post()
  @ApiOperation({ summary: 'Criar unidade de cobrança' })
  create(@Body() body: Record<string, unknown>) {
    return this.service.createUnidade(body);
  }

  @RequirePermission('cobranca-unidades', 'edit')
  @Put(':id')
  @ApiOperation({ summary: 'Atualizar unidade de cobrança' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.updateUnidade(id, body);
  }

  @RequirePermission('cobranca-unidades', 'delete')
  @Delete(':id')
  @ApiOperation({ summary: 'Remover unidade de cobrança (soft delete)' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.service.removeUnidade(id);
  }

  @Get(':id/contatos')
  @ApiOperation({ summary: 'Listar contatos de uma unidade de cobrança' })
  findContatos(@Param('id', ParseIntPipe) id: number) {
    return this.service.findContatos(id);
  }

  @RequirePermission(['cobranca-unidades', 'cobranca-registros'], 'create')
  @Post(':id/contatos')
  @ApiOperation({ summary: 'Criar contato para uma unidade de cobrança' })
  createContato(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.createContato(id, body);
  }

  @RequirePermission(['cobranca-unidades', 'cobranca-registros'], 'edit')
  @Put(':id/contatos/:contatoId')
  @ApiOperation({ summary: 'Atualizar contato de uma unidade de cobrança' })
  updateContato(
    @Param('id', ParseIntPipe) id: number,
    @Param('contatoId', ParseIntPipe) contatoId: number,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.updateContato(id, contatoId, body);
  }

  @RequirePermission(['cobranca-unidades', 'cobranca-registros'], 'edit')
  @Delete(':id/contatos/:contatoId')
  @ApiOperation({ summary: 'Remover contato de uma unidade de cobrança' })
  removeContato(
    @Param('id', ParseIntPipe) id: number,
    @Param('contatoId', ParseIntPipe) contatoId: number
  ) {
    return this.service.removeContato(id, contatoId);
  }
}
