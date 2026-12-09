import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { GestaoCobrancaService } from './gestao-cobranca.service';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { RequireModule } from '../auth/decorators/require-module.decorator';

@ApiTags('Gestão de Cobrança')
@ApiBearerAuth()
@RequireModule('financeiro')
@Controller({ path: 'gestao-cobranca/registros', version: '1' })
export class RegistrosCobrancaController {
  constructor(private readonly service: GestaoCobrancaService) {}

  @Get()
  @ApiOperation({ summary: 'Listar registros de cobrança do tenant' })
  findAll(
    @CurrentUser() user: JwtPayload,
    @Query('unidade') unidade: string,
    @Query('status') status: string,
    @Query('de') de: string,
    @Query('ate') ate: string,
    @Query('clienteId') clienteId?: string,
  ) {
    return this.service.findAllRegistros(user, { unidade, status, de, ate, clienteId: clienteId ? Number(clienteId) : undefined });
  }

  @Get('por-cobranca/:cobrancaId')
  @ApiOperation({ summary: 'Buscar o registro de cobrança (débito) vinculado a uma cobrança' })
  findDaCobranca(@Param('cobrancaId', ParseIntPipe) cobrancaId: number, @CurrentUser() user: JwtPayload) {
    return this.service.findRegistroDaCobranca(cobrancaId, user);
  }

  @Get('itens/:cobrancaId')
  @ApiOperation({ summary: 'Listar os itens (débitos) de uma cobrança, com juros/multa/honorários calculados' })
  findItens(@Param('cobrancaId', ParseIntPipe) cobrancaId: number, @CurrentUser() user: JwtPayload) {
    return this.service.findItensDaCobranca(cobrancaId, user);
  }

  @Post()
  @ApiOperation({ summary: 'Criar um registro de cobrança (débito) para uma unidade' })
  create(@CurrentUser() user: JwtPayload, @Body() body: Record<string, unknown>) {
    return this.service.createRegistroCobranca(body, user);
  }

  @Post('excluir-lote')
  @ApiOperation({ summary: 'Remover vários itens (débitos) de uma vez' })
  removeLote(@CurrentUser() user: JwtPayload, @Body() body: { ids?: number[] }) {
    return this.service.removeRegistrosCobranca(body.ids ?? [], user);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Atualizar um registro de cobrança (débito)' })
  update(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload, @Body() body: Record<string, unknown>) {
    return this.service.updateRegistroCobranca(id, body, user);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Remover um item (débito) de uma cobrança' })
  remove(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.removeRegistroCobranca(id, user);
  }
}
