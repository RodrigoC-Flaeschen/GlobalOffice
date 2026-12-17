import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { GestaoCobrancaService } from './gestao-cobranca.service';
import { RequireModule, RequireFeature } from '../auth/decorators/require-module.decorator';
import { RequirePermission } from 'src/modules/auth/decorators/require-permission.decorator';

@ApiTags('Gestão de Cobrança')
@ApiBearerAuth()
@RequireModule('financeiro')
@RequireFeature('gestao-cobranca')
@Controller({ path: 'gestao-cobranca/textos-notificacao', version: '1' })
export class CobrancaTextosNotificacaoController {
  constructor(private readonly service: GestaoCobrancaService) {}

  @Get()
  @ApiOperation({ summary: 'Listar configurações de textos de notificação' })
  findAll() {
    return this.service.findAllTextosNotificacao();
  }

  @RequirePermission('cobranca-textos', 'create')
  @Post()
  @ApiOperation({ summary: 'Criar configuração de texto de notificação' })
  create(@Body() body: Record<string, unknown>) {
    return this.service.createTextoNotificacao(body);
  }

  @RequirePermission('cobranca-textos', 'edit')
  @Put(':id')
  @ApiOperation({ summary: 'Atualizar configuração de texto de notificação' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.updateTextoNotificacao(id, body);
  }

  @RequirePermission('cobranca-textos', 'delete')
  @Delete(':id')
  @ApiOperation({ summary: 'Remover configuração de texto de notificação' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.service.removeTextoNotificacao(id);
  }
}
