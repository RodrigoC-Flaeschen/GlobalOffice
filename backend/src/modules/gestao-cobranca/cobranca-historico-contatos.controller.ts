import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { GestaoCobrancaService } from './gestao-cobranca.service';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { RequireModule } from '../auth/decorators/require-module.decorator';

@ApiTags('Gestão de Cobrança')
@ApiBearerAuth()
@RequireModule('financeiro')
@Controller({ path: 'gestao-cobranca/historico-contatos', version: '1' })
export class CobrancaHistoricoContatosController {
  constructor(private readonly service: GestaoCobrancaService) {}

  @Get()
  @ApiOperation({ summary: 'Listar histórico de contatos de uma cobrança' })
  findAll(@CurrentUser() user: JwtPayload, @Query('cobrancaId', ParseIntPipe) cobrancaId: number) {
    return this.service.findAllHistoricoContatos(cobrancaId, user);
  }

  @Post()
  @ApiOperation({ summary: 'Registrar um contato no histórico da cobrança' })
  create(@CurrentUser() user: JwtPayload, @Body() body: Record<string, unknown>) {
    return this.service.createHistoricoContato(body, user);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Atualizar um registro do histórico de contatos' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.updateHistoricoContato(id, body, user);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Remover um registro do histórico de contatos' })
  remove(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.removeHistoricoContato(id, user);
  }
}
