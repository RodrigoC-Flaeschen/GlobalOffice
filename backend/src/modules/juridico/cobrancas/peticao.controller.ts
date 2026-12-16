/*
 * Gerar petição (Jurídico › Cobranças/Execuções): exige o módulo Jurídico e o recurso
 * cobrancas. Os modelos vêm do Editor de Documentos e o documento pronto vai para
 * Documentos Registrados.
 */
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Put,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  RequireFeature,
  RequireModule,
} from 'src/modules/auth/decorators/require-module.decorator';
import { PeticaoService } from './peticao.service';
import { GerarPeticaoDto, SalvarPeticaoDto } from './dto/peticao.dto';
import { RequirePermission } from 'src/modules/auth/decorators/require-permission.decorator';

@ApiTags('Jurídico - Cobranças')
@ApiBearerAuth()
@RequireModule('juridico')
@RequireFeature('cobrancas')
@Controller({ path: 'juridico/cobrancas/peticao', version: '1' })
export class PeticaoController {
  constructor(private readonly service: PeticaoService) {}

  @Get('modelos')
  @ApiOperation({
    summary: 'Documentos padronizados (modelos do Editor de Documentos)',
  })
  modelos() {
    return this.service.modelos();
  }

  @Post('gerar')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Preenche o modelo com cliente, processo, devedor e acordo',
  })
  gerar(@Body() dto: GerarPeticaoDto) {
    return this.service.gerar(dto);
  }

  @RequirePermission('gerar-peticao', 'create')
  @Post()
  @ApiOperation({ summary: 'Guarda o documento em Documentos Registrados' })
  salvar(@Body() dto: SalvarPeticaoDto) {
    return this.service.salvar(dto);
  }

  @RequirePermission('gerar-peticao', 'edit')
  @Put(':id')
  @ApiOperation({
    summary: 'Atualiza o documento guardado (por exemplo, depois de assinar)',
  })
  atualizar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SalvarPeticaoDto,
  ) {
    return this.service.salvar(dto, id);
  }
}
