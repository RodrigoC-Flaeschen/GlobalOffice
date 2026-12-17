import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { GestaoCobrancaService } from './gestao-cobranca.service';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { RequireModule, RequireFeature } from '../auth/decorators/require-module.decorator';
import { RequirePermission } from 'src/modules/auth/decorators/require-permission.decorator';

@ApiTags('Gestão de Cobrança')
@ApiBearerAuth()
@RequireModule('financeiro')
@RequireFeature('gestao-cobranca')
@Controller({ path: 'gestao-cobranca/tarefas', version: '1' })
export class CobrancaTarefasController {
  constructor(private readonly service: GestaoCobrancaService) {}

  @Get()
  @ApiOperation({ summary: 'Listar tarefas de um cliente (opcionalmente filtradas por cobrança)' })
  findAll(
    @Query('clienteId', ParseIntPipe) clienteId: number,
    @Query('cobrancaId') cobrancaId?: string,
  ) {
    return this.service.findAllTarefas(clienteId, cobrancaId ? Number(cobrancaId) : undefined);
  }

  @RequirePermission('cobranca-registros', 'create')
  @Post()
  @ApiOperation({ summary: 'Criar tarefa para um cliente' })
  create(@CurrentUser() user: JwtPayload, @Body() body: Record<string, unknown>) {
    return this.service.createTarefa(body, user);
  }

  @RequirePermission('cobranca-registros', 'create')
  @Post('lote')
  @ApiOperation({ summary: 'Criar várias tarefas de uma vez para um cliente (Distribuir Tarefas a partir de um Fluxo)' })
  createLote(@Body() body: Record<string, unknown>) {
    return this.service.createTarefasEmLote(body as any);
  }

  @RequirePermission('cobranca-registros', 'delete')
  @Post('excluir-lote')
  @ApiOperation({ summary: 'Remover várias tarefas de uma vez' })
  removeLote(@Body() body: { ids?: number[] }) {
    return this.service.removeTarefasEmLote(body.ids ?? []);
  }

  @RequirePermission('cobranca-registros', 'edit')
  @Put(':id')
  @ApiOperation({ summary: 'Atualizar tarefa (ex: concluir)' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.updateTarefa(id, body);
  }

  @RequirePermission('cobranca-registros', 'delete')
  @Delete(':id')
  @ApiOperation({ summary: 'Remover tarefa (soft delete)' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.service.removeTarefa(id);
  }
}
