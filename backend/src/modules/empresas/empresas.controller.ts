/*
 * EmpresasController — endpoints REST para gestão de empresas.
 * Todas as rotas exigem autenticação JWT (guard global).
 * Filtro de tenant aplicado automaticamente pelo service.
 */
import { Controller, Get, Post, Put, Delete, Patch, Body, Param, ParseIntPipe } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { EmpresasService } from './empresas.service';
import { CreateEmpresaDto } from './dto/create-empresa.dto';
import { NoModuleRequired } from '../auth/decorators/require-module.decorator';
import { RequirePermission } from 'src/modules/auth/decorators/require-permission.decorator';

@ApiTags('Empresas')
@ApiBearerAuth()
@NoModuleRequired()
@Controller({ path: 'empresas', version: '1' })
export class EmpresasController {
  constructor(private readonly service: EmpresasService) {}

  @Get()
  @ApiOperation({ summary: 'Listar empresas do tenant' })
  findAll() {
    return this.service.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detalhe de uma empresa' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOne(id);
  }

  @RequirePermission('empresas', 'create')
  @Post()
  @ApiOperation({ summary: 'Criar empresa' })
  create(@Body() dto: CreateEmpresaDto) {
    return this.service.create(dto);
  }

  @RequirePermission('empresas', 'edit')
  @Put(':id')
  @ApiOperation({ summary: 'Atualizar empresa' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreateEmpresaDto,
  ) {
    return this.service.update(id, dto);
  }

  @RequirePermission('empresas', 'delete')
  @Delete(':id')
  @ApiOperation({ summary: 'Remover empresa (soft delete)' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.service.remove(id);
  }

  @RequirePermission('empresas', 'edit')
  @Patch(':id/principal')
  @ApiOperation({ summary: 'Definir empresa como principal do tenant' })
  setPrincipal(@Param('id', ParseIntPipe) id: number) {
    return this.service.setPrincipal(id);
  }
}
