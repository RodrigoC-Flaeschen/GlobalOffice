/*
 * EscritoriosController — endpoints REST para gestão de escritórios.
 * Todas as rotas exigem autenticação JWT (guard global).
 * Filtro de tenant aplicado automaticamente pelo service.
 */
import { Controller, Get, Post, Put, Delete, Body, Param, ParseIntPipe, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { EscritoriosService } from './escritorios.service';
import { NoModuleRequired } from '../auth/decorators/require-module.decorator';

@ApiTags('Escritorios')
@ApiBearerAuth()
@NoModuleRequired()
@Controller({ path: 'escritorios', version: '1' })
export class EscritoriosController {
  constructor(private readonly service: EscritoriosService) {}

  @Get()
  @ApiOperation({ summary: 'Listar escritórios do tenant' })
  findAll(@Query('empresaId') empresaId?: string) {
    return this.service.findAll(empresaId ? Number(empresaId) : undefined);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detalhe de um escritório' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOne(id);
  }

  @Post()
  @ApiOperation({ summary: 'Criar escritório' })
  create(@Body() body: any) {
    return this.service.create(body);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Atualizar escritório' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: any,
  ) {
    return this.service.update(id, body);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Remover escritório (soft delete)' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.service.remove(id);
  }
}
