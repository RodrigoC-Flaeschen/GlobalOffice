import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { WhatsappLogsService } from './whatsapp-logs.service';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { RequireModule } from '../auth/decorators/require-module.decorator';

@ApiTags('WhatsApp Logs')
@ApiBearerAuth()
@RequireModule('whatsapp')
@Controller({ path: 'whatsapp/logs', version: '1' })
export class WhatsappLogsController {
  constructor(private readonly service: WhatsappLogsService) {}

  @Get()
  @ApiOperation({ summary: 'Listar histórico de mensagens WhatsApp' })
  findAll(
    @CurrentUser() user: JwtPayload,
    @Query('page') page = '1',
    @Query('limit') limit = '10',
    @Query('search') search = '',
  ) {
    return this.service.findAll(user, Number(page), Number(limit), search);
  }
}
