import { Controller, Get, Put, Post, Body } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { SmtpService } from './smtp.service';
import { SmtpConfigDto, SmtpTestDto } from './dto/smtp-config.dto';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { NoModuleRequired } from '../auth/decorators/require-module.decorator';

@ApiTags('SMTP')
@ApiBearerAuth()
@NoModuleRequired()
@Controller({ path: 'smtp', version: '1' })
export class SmtpController {
  constructor(private readonly service: SmtpService) {}

  @Get()
  @ApiOperation({ summary: 'Carregar configuração SMTP' })
  findOne(@CurrentUser() user: JwtPayload) {
    return this.service.findOne(user);
  }

  @Put()
  @ApiOperation({ summary: 'Salvar configuração SMTP' })
  save(@CurrentUser() user: JwtPayload, @Body() dto: SmtpConfigDto) {
    return this.service.save(user, dto);
  }

  @Post('test')
  @ApiOperation({ summary: 'Enviar e-mail de teste SMTP' })
  test(@CurrentUser() user: JwtPayload, @Body() dto: SmtpTestDto) {
    return this.service.test(user, dto);
  }
}
