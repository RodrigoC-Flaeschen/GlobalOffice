import { Controller, Get, Post, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { IndicesCorrecaoService } from './indices-correcao.service';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { NoModuleRequired } from '../auth/decorators/require-module.decorator';
import { RequireMaster } from '../auth/decorators/require-master.decorator';

@ApiTags('Índices de Correção')
@ApiBearerAuth()
@NoModuleRequired()
@Controller({ path: 'indices-correcao', version: '1' })
export class IndicesCorrecaoController {
  constructor(private readonly service: IndicesCorrecaoService) {}

  @Get('tipos')
  @ApiOperation({ summary: 'Listar os tipos de índice disponíveis (INPC, IGPM, IPCA...)' })
  listarTipos() {
    return this.service.listarTipos();
  }

  @Get()
  @ApiOperation({ summary: 'Listar índices de correção com filtros' })
  findAll(
    @Query('indice') indice = 'IPCA',
    @Query('periodo') periodo?: string,
    @Query('variacao') variacao?: string,
  ) {
    return this.service.findAll(indice, periodo, variacao);
  }

  @Post('atualizar')
  @RequireMaster()
  @ApiOperation({ summary: 'Buscar e atualizar todos os índices da API do Banco Central' })
  atualizarDosBCB(@CurrentUser() _user: JwtPayload) {
    return this.service.atualizarTodos();
  }
}
