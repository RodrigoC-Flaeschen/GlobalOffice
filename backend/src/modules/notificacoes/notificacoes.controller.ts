/*
 * Sininho do topo (comum a todos os clientes e módulos): cada usuário lê e marca como
 * lidos só os próprios avisos.
 */
import { Controller, Get, Param, ParseIntPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { NoModuleRequired } from '../auth/decorators/require-module.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { NotificacoesService } from './notificacoes.service';

@ApiTags('Notificações')
@ApiBearerAuth()
@NoModuleRequired()
@Controller({ path: 'notificacoes', version: '1' })
export class NotificacoesController {
  constructor(private readonly service: NotificacoesService) {}

  @Get()
  @ApiOperation({
    summary: 'Últimos avisos do usuário e quantos não foram lidos',
  })
  listar(@CurrentUser() user: JwtPayload) {
    return this.service.listar(user.sub);
  }

  @Get('nao-lidas')
  @ApiOperation({ summary: 'Quantos avisos o usuário ainda não leu' })
  async naoLidas(@CurrentUser() user: JwtPayload) {
    return { naoLidas: await this.service.naoLidas(user.sub) };
  }

  @Post('todas/lidas')
  @ApiOperation({ summary: 'Marca todos os avisos do usuário como lidos' })
  marcarTodas(@CurrentUser() user: JwtPayload) {
    return this.service.marcarTodas(user.sub);
  }

  @Post(':id/lida')
  @ApiOperation({ summary: 'Marca um aviso como lido' })
  marcarLida(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.service.marcarLida(user.sub, id);
  }
}
