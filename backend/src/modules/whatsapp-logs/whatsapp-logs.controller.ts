import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { WhatsappLogsService } from './whatsapp-logs.service';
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
    @Query('page') page = '1',
    @Query('limit') limit = '10',
    @Query('search') search = '',
  ) {
    return this.service.findAll(Number(page), Number(limit), search);
  }
}
