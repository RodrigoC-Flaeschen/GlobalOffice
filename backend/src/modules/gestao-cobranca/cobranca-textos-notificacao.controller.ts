import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { GestaoCobrancaService } from './gestao-cobranca.service';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { RequireModule } from '../auth/decorators/require-module.decorator';

@ApiTags('Gestão de Cobrança')
@ApiBearerAuth()
@RequireModule('financeiro')
@Controller({ path: 'gestao-cobranca/textos-notificacao', version: '1' })
export class CobrancaTextosNotificacaoController {
  constructor(private readonly service: GestaoCobrancaService) {}

  @Get()
  @ApiOperation({ summary: 'Listar configurações de textos de notificação' })
  findAll(@CurrentUser() user: JwtPayload) {
    return this.service.findAllTextosNotificacao(user);
  }

  @Post()
  @ApiOperation({ summary: 'Criar configuração de texto de notificação' })
  create(@CurrentUser() user: JwtPayload, @Body() body: Record<string, unknown>) {
    return this.service.createTextoNotificacao(body, user);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Atualizar configuração de texto de notificação' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.updateTextoNotificacao(id, body, user);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Remover configuração de texto de notificação' })
  remove(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.service.removeTextoNotificacao(id, user);
  }
}
