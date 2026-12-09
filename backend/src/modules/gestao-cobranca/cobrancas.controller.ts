import { Body, Controller, Get, Param, ParseIntPipe, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { GestaoCobrancaService } from './gestao-cobranca.service';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { RequireModule } from '../auth/decorators/require-module.decorator';

@ApiTags('Gestão de Cobrança')
@ApiBearerAuth()
@RequireModule('financeiro')
@Controller({ path: 'gestao-cobranca/cobrancas', version: '1' })
export class CobrancasController {
  constructor(private readonly service: GestaoCobrancaService) {}

  @Get()
  @ApiOperation({ summary: 'Listar cobranças (casos por unidade) do cliente' })
  findAll(
    @CurrentUser() user: JwtPayload,
    @Query('clienteId') clienteId: string,
    @Query('busca') busca: string,
    @Query('prazo') prazo: string,
    @Query('status') status: string,
    @Query('negociacao') negociacao: string,
    @Query('tipoCobranca') tipoCobranca: string,
  ) {
    return this.service.findAllCobrancas(user, {
      clienteId: clienteId ? Number(clienteId) : undefined,
      busca,
      prazo,
      status,
      negociacao,
      tipoCobranca,
    });
  }

  @Post()
  @ApiOperation({ summary: 'Criar uma cobrança (novo caso) para uma unidade' })
  create(@CurrentUser() user: JwtPayload, @Body() body: Record<string, unknown>) {
    return this.service.createCobranca(body, user);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Atualizar cobrança (editar, encerrar, mudar status)' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.updateCobranca(id, body, user);
  }
}
