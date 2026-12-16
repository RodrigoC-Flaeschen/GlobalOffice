import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { EstoqueService } from './estoque.service';
import { RequireModule } from '../auth/decorators/require-module.decorator';
import { RequirePermission } from 'src/modules/auth/decorators/require-permission.decorator';

@ApiTags('Estoque')
@ApiBearerAuth()
@RequireModule('financeiro')
@Controller({ path: 'estoque/movimentacoes', version: '1' })
export class EstoqueController {
  constructor(private readonly service: EstoqueService) {}

  @Get()
  @ApiOperation({ summary: 'Listar movimentações de estoque do tenant' })
  findAll() {
    return this.service.findAllMovimentacoes();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detalhe de uma movimentação de estoque' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOneMovimentacao(id);
  }

  @RequirePermission('estoque-movimentacao', 'create')
  @Post()
  @ApiOperation({ summary: 'Criar movimentação de estoque' })
  create(@Body() body: Record<string, unknown>) {
    return this.service.createMovimentacao(body);
  }

  @RequirePermission('estoque-movimentacao', 'edit')
  @Put(':id')
  @ApiOperation({ summary: 'Atualizar movimentação de estoque' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.updateMovimentacao(id, body);
  }

  @RequirePermission('estoque-movimentacao', 'delete')
  @Delete(':id')
  @ApiOperation({ summary: 'Remover movimentação de estoque (soft delete)' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.service.removeMovimentacao(id);
  }
}
