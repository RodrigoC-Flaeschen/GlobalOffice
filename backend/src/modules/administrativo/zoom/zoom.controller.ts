import { Body, Controller, Get, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequireModule } from '../../auth/decorators/require-module.decorator';
import { RequirePermission } from 'src/modules/auth/decorators/require-permission.decorator';
import { ZoomService } from './zoom.service';
import { CriarReuniaoDto, ZoomConfigDto } from './zoom.dto';

@ApiTags('Administrativo')
@ApiBearerAuth()
@RequireModule('administrativo')
@Controller({ path: 'administrativo/zoom', version: '1' })
export class ZoomController {
  constructor(private readonly service: ZoomService) {}

  @RequirePermission('zoom-config', 'view')
  @Get('config')
  @ApiOperation({
    summary: 'Dados da conta ZOOM (o Client Secret vem mascarado)',
  })
  config() {
    return this.service.config();
  }

  @RequirePermission('zoom-config', 'edit')
  @Put('config')
  @ApiOperation({ summary: 'Grava os dados da conta ZOOM' })
  gravar(@Body() dto: ZoomConfigDto) {
    return this.service.gravar(dto);
  }

  @RequirePermission(
    ['agenda-atendimento', 'agenda', 'registro-atendimento'],
    'create',
  )
  @Post('reuniao')
  @ApiOperation({ summary: 'Cria a reunião no ZOOM e devolve o link' })
  criarReuniao(@Body() dto: CriarReuniaoDto) {
    return this.service.criarReuniao(dto);
  }
}
