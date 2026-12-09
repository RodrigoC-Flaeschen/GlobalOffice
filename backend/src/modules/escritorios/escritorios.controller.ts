/*
 * EscritoriosController — endpoints REST para gestão de escritórios.
 * Todas as rotas exigem autenticação JWT (guard global).
 * Filtro de tenant aplicado automaticamente pelo service.
 */
import { Controller, Get, Post, Put, Delete, Body, Param, ParseIntPipe, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { EscritoriosService } from './escritorios.service';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { NoModuleRequired } from '../auth/decorators/require-module.decorator';

@ApiTags('Escritorios')
@ApiBearerAuth()
@NoModuleRequired()
@Controller({ path: 'escritorios', version: '1' })
export class EscritoriosController {
  constructor(private readonly service: EscritoriosService) {}

  @Get()
  @ApiOperation({ summary: 'Listar escritórios do tenant' })
  findAll(@CurrentUser() user: JwtPayload, @Query('empresaId') empresaId?: string) {
    return this.service.findAll(user, empresaId ? Number(empresaId) : undefined);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detalhe de um escritório' })
  findOne(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.findOne(id, user);
  }

  @Post()
  @ApiOperation({ summary: 'Criar escritório' })
  create(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.service.create(body, user);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Atualizar escritório' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: any,
  ) {
    return this.service.update(id, body, user);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Remover escritório (soft delete)' })
  remove(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.remove(id, user);
  }
}
