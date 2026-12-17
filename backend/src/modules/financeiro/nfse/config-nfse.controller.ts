import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Put,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequireModule } from '../../auth/decorators/require-module.decorator';
import { RequirePermission } from 'src/modules/auth/decorators/require-permission.decorator';
import { ConfigNfseService } from './config-nfse.service';
import { ConfigNfseDto } from './config-nfse.dto';

@ApiTags('Financeiro')
@ApiBearerAuth()
@RequireModule('financeiro')
@Controller({ path: 'financeiro/config/nfse', version: '1' })
export class ConfigNfseController {
  constructor(private readonly service: ConfigNfseService) {}

  @Get()
  @ApiOperation({ summary: 'Configuração da NFS-e de cada empresa' })
  listar() {
    return this.service.listar();
  }

  @RequirePermission('config-nfse', 'edit')
  @Put(':empresaId')
  @ApiOperation({
    summary: 'Grava a configuração da NFS-e da empresa (inclui IBS/CBS)',
  })
  gravar(
    @Param('empresaId', ParseIntPipe) empresaId: number,
    @Body() dto: ConfigNfseDto,
  ) {
    return this.service.gravar(empresaId, dto);
  }
}
