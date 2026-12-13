import { memoryUploadOptions, DOCUMENT_EXTENSIONS } from 'src/common/upload';
import {
  Controller, Get, Put, Post, Body,
  UploadedFile, UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { IsString, IsOptional } from 'class-validator';
import { WhatsappConfigService, WhatsappConfigDto } from './whatsapp-config.service';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { RequireModule } from '../auth/decorators/require-module.decorator';

class TestSendDto {
  @IsString()
  @IsOptional()
  destinatario?: string;

  @IsString()
  @IsOptional()
  mensagem?: string;
}

@ApiTags('WhatsApp Config')
@ApiBearerAuth()
@RequireModule('whatsapp')
@Controller({ path: 'whatsapp/config', version: '1' })
export class WhatsappConfigController {
  constructor(private readonly service: WhatsappConfigService) {}

  @Get()
  @ApiOperation({ summary: 'Obter configuração do WhatsApp' })
  findOne(@CurrentUser() user: JwtPayload) {
    return this.service.findOne(user);
  }

  @Put()
  @ApiOperation({ summary: 'Salvar configuração do WhatsApp' })
  save(@CurrentUser() user: JwtPayload, @Body() dto: WhatsappConfigDto) {
    return this.service.save(user, dto);
  }

  @Post('clear')
  @ApiOperation({ summary: 'Apagar campos da configuração do WhatsApp' })
  clear(@CurrentUser() user: JwtPayload) {
    return this.service.clear(user);
  }

  @Post('test')
  @ApiOperation({ summary: 'Testar integração Whaticket — enviar mensagem de texto' })
  test(@CurrentUser() user: JwtPayload, @Body() dto: TestSendDto) {
    return this.service.test(user, dto.destinatario, dto.mensagem);
  }

  @Post('test-file')
  @UseInterceptors(FileInterceptor('arquivo', memoryUploadOptions({ allowed: DOCUMENT_EXTENSIONS, maxBytes: 16 * 1024 * 1024 })))
  @ApiOperation({ summary: 'Testar integração Whaticket — enviar arquivo' })
  testFile(
    @CurrentUser() user: JwtPayload,
    @Body('destinatario') destinatario: string,
    @Body('mensagem') mensagem: string,
    @UploadedFile() arquivo: Express.Multer.File,
  ) {
    return this.service.testFile(user, destinatario, arquivo, mensagem);
  }
}
