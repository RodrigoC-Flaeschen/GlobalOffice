import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { GestaoCobrancaService } from './gestao-cobranca.service';
import { RequireModule, RequireFeature } from '../auth/decorators/require-module.decorator';
import { RequirePermission } from 'src/modules/auth/decorators/require-permission.decorator';

@ApiTags('Gestão de Cobrança')
@ApiBearerAuth()
@RequireModule('financeiro')
@RequireFeature('gestao-cobranca')
@Controller({ path: 'gestao-cobranca/registros', version: '1' })
export class RegistrosCobrancaController {
  constructor(private readonly service: GestaoCobrancaService) {}

  @Get()
  @ApiOperation({ summary: 'Listar registros de cobrança do tenant' })
  findAll(
    @Query('unidade') unidade: string,
    @Query('status') status: string,
    @Query('de') de: string,
    @Query('ate') ate: string,
    @Query('clienteId') clienteId?: string,
  ) {
    return this.service.findAllRegistros({ unidade, status, de, ate, clienteId: clienteId ? Number(clienteId) : undefined });
  }

  @Get('por-cobranca/:cobrancaId')
  @ApiOperation({ summary: 'Buscar o registro de cobrança (débito) vinculado a uma cobrança' })
  findDaCobranca(@Param('cobrancaId', ParseIntPipe) cobrancaId: number) {
    return this.service.findRegistroDaCobranca(cobrancaId);
  }

  @Get('itens/:cobrancaId')
  @ApiOperation({ summary: 'Listar os itens (débitos) de uma cobrança, com juros/multa/honorários calculados' })
  findItens(@Param('cobrancaId', ParseIntPipe) cobrancaId: number) {
    return this.service.findItensDaCobranca(cobrancaId);
  }

  @RequirePermission('cobranca-registros', 'create')
  @Post()
  @ApiOperation({ summary: 'Criar um registro de cobrança (débito) para uma unidade' })
  create(@Body() body: Record<string, unknown>) {
    return this.service.createRegistroCobranca(body);
  }

  @RequirePermission('cobranca-registros', 'delete')
  @Post('excluir-lote')
  @ApiOperation({ summary: 'Remover vários itens (débitos) de uma vez' })
  removeLote(@Body() body: { ids?: number[] }) {
    return this.service.removeRegistrosCobranca(body.ids ?? []);
  }

  @RequirePermission('cobranca-registros', 'edit')
  @Put(':id')
  @ApiOperation({ summary: 'Atualizar um registro de cobrança (débito)' })
  update(@Param('id', ParseIntPipe) id: number, @Body() body: Record<string, unknown>) {
    return this.service.updateRegistroCobranca(id, body);
  }

  @RequirePermission('cobranca-registros', 'delete')
  @Delete(':id')
  @ApiOperation({ summary: 'Remover um item (débito) de uma cobrança' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.service.removeRegistroCobranca(id);
  }
}
