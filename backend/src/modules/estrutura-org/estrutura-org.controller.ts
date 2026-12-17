/*
 * EstruturaOrgController — endpoints REST para gestão de setores/departamentos.
 * Todas as rotas exigem autenticação JWT (guard global).
 * Filtro de tenant aplicado automaticamente pelo service.
 */
import { Controller, Get, Post, Put, Delete, Body, Param, ParseIntPipe, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { EstruturaOrgService } from './estrutura-org.service';
import { NoModuleRequired } from '../auth/decorators/require-module.decorator';
import { RequirePermission } from 'src/modules/auth/decorators/require-permission.decorator';

@ApiTags('Estrutura Organizacional')
@ApiBearerAuth()
@NoModuleRequired()
@Controller({ path: 'estrutura-organizacional', version: '1' })
export class EstruturaOrgController {
  constructor(private readonly service: EstruturaOrgService) {}

  @Get()
  @ApiOperation({ summary: 'Listar setores do tenant' })
  findAll(@Query('empresaId') empresaId?: string, @Query('escritorioId') escritorioId?: string) {
    return this.service.findAll(empresaId ? Number(empresaId) : undefined, escritorioId ? Number(escritorioId) : undefined);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detalhe de um setor' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOne(id);
  }

  @RequirePermission('estrutura-org', 'create')
  @Post()
  @ApiOperation({ summary: 'Criar setor' })
  create(@Body() body: any) {
    return this.service.create(body);
  }

  @RequirePermission('estrutura-org', 'edit')
  @Put(':id')
  @ApiOperation({ summary: 'Atualizar setor' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: any,
  ) {
    return this.service.update(id, body);
  }

  @RequirePermission('estrutura-org', 'delete')
  @Delete(':id')
  @ApiOperation({ summary: 'Remover setor (soft delete)' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.service.remove(id);
  }
}
