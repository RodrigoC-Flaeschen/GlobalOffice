/*
 * Global Chat (comum a todos os clientes e módulos): mensagens entre os usuários do
 * mesmo cliente. Cada um só vê as conversas de que participa.
 */
import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { NoModuleRequired } from '../auth/decorators/require-module.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { ChatService } from './chat.service';
import { ConversaQueryDto, EnviarMensagemDto } from './chat.dto';

@ApiTags('Global Chat')
@ApiBearerAuth()
@NoModuleRequired()
@Controller({ path: 'chat', version: '1' })
export class ChatController {
  constructor(private readonly service: ChatService) {}

  @Get('contatos')
  @ApiOperation({
    summary: 'Usuários do cliente com as mensagens não lidas de cada um',
  })
  contatos(@CurrentUser() user: JwtPayload) {
    return this.service.contatos(user.sub);
  }

  @Get('nao-lidas')
  @ApiOperation({ summary: 'Quantas mensagens o usuário ainda não leu' })
  async naoLidas(@CurrentUser() user: JwtPayload) {
    return { naoLidas: await this.service.naoLidas(user.sub) };
  }

  @Get(':usuarioId')
  @ApiOperation({
    summary:
      'Mensagens da conversa com um usuário (marca as recebidas como lidas)',
  })
  conversa(
    @CurrentUser() user: JwtPayload,
    @Param('usuarioId', ParseUUIDPipe) usuarioId: string,
    @Query() q: ConversaQueryDto,
  ) {
    return this.service.conversa(user.sub, usuarioId, q.antesDe);
  }

  @Post(':usuarioId')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @ApiOperation({ summary: 'Envia uma mensagem para um usuário' })
  enviar(
    @CurrentUser() user: JwtPayload,
    @Param('usuarioId', ParseUUIDPipe) usuarioId: string,
    @Body() dto: EnviarMensagemDto,
  ) {
    return this.service.enviar(user.sub, usuarioId, dto.texto);
  }
}
