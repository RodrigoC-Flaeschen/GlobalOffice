import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { EstoqueService } from './estoque.service';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { RequireModule } from '../auth/decorators/require-module.decorator';

@ApiTags('Estoque')
@ApiBearerAuth()
@RequireModule('financeiro')
@Controller({ path: 'estoque/movimentacoes', version: '1' })
export class EstoqueController {
  constructor(private readonly service: EstoqueService) {}

  @Get()
  @ApiOperation({ summary: 'Listar movimentações de estoque do tenant' })
  findAll(@CurrentUser() user: JwtPayload) {
    return this.service.findAllMovimentacoes(user);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detalhe de uma movimentação de estoque' })
  findOne(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.findOneMovimentacao(id, user);
  }

  @Post()
  @ApiOperation({ summary: 'Criar movimentação de estoque' })
  create(@CurrentUser() user: JwtPayload, @Body() body: Record<string, unknown>) {
    return this.service.createMovimentacao(body, user);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Atualizar movimentação de estoque' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.updateMovimentacao(id, body, user);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Remover movimentação de estoque (soft delete)' })
  remove(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.removeMovimentacao(id, user);
  }
}
