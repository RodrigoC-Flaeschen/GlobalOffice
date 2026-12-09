/*
 * EstruturaOrgController — endpoints REST para gestão de setores/departamentos.
 * Todas as rotas exigem autenticação JWT (guard global).
 * Filtro de tenant aplicado automaticamente pelo service.
 */
import { Controller, Get, Post, Put, Delete, Body, Param, ParseIntPipe, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { EstruturaOrgService } from './estrutura-org.service';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { NoModuleRequired } from '../auth/decorators/require-module.decorator';

@ApiTags('Estrutura Organizacional')
@ApiBearerAuth()
@NoModuleRequired()
@Controller({ path: 'estrutura-organizacional', version: '1' })
export class EstruturaOrgController {
  constructor(private readonly service: EstruturaOrgService) {}

  @Get()
  @ApiOperation({ summary: 'Listar setores do tenant' })
  findAll(@CurrentUser() user: JwtPayload, @Query('empresaId') empresaId?: string, @Query('escritorioId') escritorioId?: string) {
    return this.service.findAll(user, empresaId ? Number(empresaId) : undefined, escritorioId ? Number(escritorioId) : undefined);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detalhe de um setor' })
  findOne(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.findOne(id, user);
  }

  @Post()
  @ApiOperation({ summary: 'Criar setor' })
  create(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.service.create(body, user);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Atualizar setor' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: any,
  ) {
    return this.service.update(id, body, user);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Remover setor (soft delete)' })
  remove(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.remove(id, user);
  }
}
