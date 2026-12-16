import { Controller, Get, Post, Put, Delete, Body, Param, Query, HttpCode, HttpStatus, BadRequestException } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { TabelasService } from './tabelas.service';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { NoModuleRequired } from '../auth/decorators/require-module.decorator';
import { RequirePermission } from 'src/modules/auth/decorators/require-permission.decorator';

@ApiTags('Tabelas')
@ApiBearerAuth()
@NoModuleRequired()
@Controller({ path: 'tabelas', version: '1' })
export class TabelasController {
  constructor(private readonly service: TabelasService) {}

  @Get('autenticacao-2fa')
  @ApiOperation({ summary: 'Retorna configuração de 2FA do tenant' })
  get2FA(@CurrentUser() user: JwtPayload) {
    return this.service.get2FAConfig(user);
  }

  @Post('autenticacao-2fa')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Salva configuração de 2FA do tenant' })
  save2FA(@CurrentUser() user: JwtPayload, @Body() body: { habilitado: boolean }) {
    return this.service.save2FAConfig(user, body.habilitado);
  }

  @Get(':tipo')
  @ApiOperation({ summary: 'Listar itens de uma tabela auxiliar' })
  findAll(
    @Param('tipo') tipo: string,
    @Query('parentId') parentId?: string,
  ) {
    if (!this.service.isAllowed(tipo)) throw new BadRequestException('Tabela inválida');
    return this.service.findAll(tipo, parentId ? +parentId : undefined);
  }

  @RequirePermission('@tabela', 'create')
  @Post(':tipo')
  @ApiOperation({ summary: 'Criar item em uma tabela auxiliar' })
  create(@Param('tipo') tipo: string, @Body() body: { descricao: string; parentId?: number; codigo?: string }) {
    if (!this.service.isAllowed(tipo)) throw new BadRequestException('Tabela inválida');
    return this.service.create(tipo, body.descricao, body.parentId, body.codigo);
  }

  @RequirePermission('@tabela', 'edit')
  @Put(':tipo/:id')
  @ApiOperation({ summary: 'Atualizar item de uma tabela auxiliar' })
  update(@Param('tipo') tipo: string, @Param('id') id: string, @CurrentUser() user: JwtPayload, @Body() body: { descricao: string; parentId?: number; codigo?: string }) {
    if (!this.service.isAllowed(tipo)) throw new BadRequestException('Tabela inválida');
    return this.service.update(tipo, +id, user, body.descricao, body.parentId, body.codigo);
  }

  @RequirePermission('@tabela', 'delete')
  @Delete(':tipo/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Excluir item de uma tabela auxiliar (soft delete)' })
  async remove(@Param('tipo') tipo: string, @Param('id') id: string, @CurrentUser() user: JwtPayload) {
    if (!this.service.isAllowed(tipo)) throw new BadRequestException('Tabela inválida');
    await this.service.remove(tipo, +id, user);
  }
}
