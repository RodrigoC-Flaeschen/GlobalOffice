import { Body, Controller, Get, Param, ParseIntPipe, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { GestaoCobrancaService } from './gestao-cobranca.service';
import { RequireModule, RequireFeature } from '../auth/decorators/require-module.decorator';
import { RequirePermission } from 'src/modules/auth/decorators/require-permission.decorator';

@ApiTags('Gestão de Cobrança')
@ApiBearerAuth()
@RequireModule('financeiro')
@RequireFeature('gestao-cobranca')
@Controller({ path: 'gestao-cobranca/cobrancas', version: '1' })
export class CobrancasController {
  constructor(private readonly service: GestaoCobrancaService) {}

  @Get()
  @ApiOperation({ summary: 'Listar cobranças (casos por unidade) do cliente' })
  findAll(
    @Query('clienteId') clienteId: string,
    @Query('busca') busca: string,
    @Query('prazo') prazo: string,
    @Query('status') status: string,
    @Query('negociacao') negociacao: string,
    @Query('tipoCobranca') tipoCobranca: string,
  ) {
    return this.service.findAllCobrancas({
      clienteId: clienteId ? Number(clienteId) : undefined,
      busca,
      prazo,
      status,
      negociacao,
      tipoCobranca,
    });
  }

  @RequirePermission('cobranca-registros', 'create')
  @Post()
  @ApiOperation({ summary: 'Criar uma cobrança (novo caso) para uma unidade' })
  create(@Body() body: Record<string, unknown>) {
    return this.service.createCobranca(body);
  }

  @RequirePermission('cobranca-registros', 'edit')
  @Put(':id')
  @ApiOperation({ summary: 'Atualizar cobrança (editar, encerrar, mudar status)' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.updateCobranca(id, body);
  }
}
