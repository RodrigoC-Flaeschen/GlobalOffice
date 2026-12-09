import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { GestaoCobrancaService } from './gestao-cobranca.service';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { RequireModule } from '../auth/decorators/require-module.decorator';

@ApiTags('Gestão de Cobrança')
@ApiBearerAuth()
@RequireModule('financeiro')
@Controller({ path: 'gestao-cobranca/tarefas', version: '1' })
export class CobrancaTarefasController {
  constructor(private readonly service: GestaoCobrancaService) {}

  @Get()
  @ApiOperation({ summary: 'Listar tarefas de um cliente (opcionalmente filtradas por cobrança)' })
  findAll(
    @CurrentUser() user: JwtPayload,
    @Query('clienteId', ParseIntPipe) clienteId: number,
    @Query('cobrancaId') cobrancaId?: string,
  ) {
    return this.service.findAllTarefas(user, clienteId, cobrancaId ? Number(cobrancaId) : undefined);
  }

  @Post()
  @ApiOperation({ summary: 'Criar tarefa para um cliente' })
  create(@CurrentUser() user: JwtPayload, @Body() body: Record<string, unknown>) {
    return this.service.createTarefa(body, user);
  }

  @Post('lote')
  @ApiOperation({ summary: 'Criar várias tarefas de uma vez para um cliente (Distribuir Tarefas a partir de um Fluxo)' })
  createLote(@CurrentUser() user: JwtPayload, @Body() body: Record<string, unknown>) {
    return this.service.createTarefasEmLote(body as any, user);
  }

  @Post('excluir-lote')
  @ApiOperation({ summary: 'Remover várias tarefas de uma vez' })
  removeLote(@CurrentUser() user: JwtPayload, @Body() body: { ids?: number[] }) {
    return this.service.removeTarefasEmLote(body.ids ?? [], user);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Atualizar tarefa (ex: concluir)' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.updateTarefa(id, body, user);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Remover tarefa (soft delete)' })
  remove(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.removeTarefa(id, user);
  }
}
