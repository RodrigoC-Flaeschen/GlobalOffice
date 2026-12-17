/*
 * DiariosController — cadastros de apoio dos Diários: destaques, exceções de órgãos e
 * varas, nomes credenciados e configuração dos robôs.
 * Exige o módulo Jurídico e o recurso "Diários" ligado no cadastro do cliente.
 */
import {
  Body,
  Controller,
  Delete,
  Get,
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
import { CurrentUser } from 'src/modules/auth/decorators/current-user.decorator';
import { JwtPayload } from 'src/modules/auth/interfaces/jwt-payload.interface';
import { DiariosService } from './diarios.service';
import {
  ConfigDiariosDto,
  CredenciadoDto,
  ItemListaDto,
  ItemListaParam,
  TipoListaParam,
  UpdateCredenciadoDto,
} from './dto/diarios.dto';
import { RequirePermission } from 'src/modules/auth/decorators/require-permission.decorator';

@ApiTags('Jurídico - Diários')
@ApiBearerAuth()
@RequireModule('juridico')
@RequireFeature('diarios')
@Controller({ path: 'juridico/diarios', version: '1' })
export class DiariosController {
  constructor(private readonly service: DiariosService) {}

  @Get('config')
  @ApiOperation({ summary: 'Configuração dos robôs de captura' })
  lerConfig() {
    return this.service.lerConfig();
  }

  @RequirePermission('diarios-config', 'edit')
  @Put('config')
  gravarConfig(@Body() dto: ConfigDiariosDto, @CurrentUser() user: JwtPayload) {
    return this.service.gravarConfig(dto, user);
  }

  @Get('credenciados')
  @ApiOperation({ summary: 'Nomes credenciados (quem recebe as publicações)' })
  listarCredenciados() {
    return this.service.listarCredenciados();
  }

  @RequirePermission('diarios-nomes', 'create')
  @Post('credenciados')
  criarCredenciado(@Body() dto: CredenciadoDto) {
    return this.service.gravarCredenciado(dto);
  }

  @RequirePermission('diarios-nomes', 'edit')
  @Put('credenciados/:id')
  alterarCredenciado(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCredenciadoDto,
  ) {
    return this.service.gravarCredenciado(dto, id);
  }

  @RequirePermission('diarios-nomes', 'delete')
  @Delete('credenciados/:id')
  removerCredenciado(@Param('id', ParseIntPipe) id: number) {
    return this.service.removerCredenciado(id);
  }

  @Get('listas/:tipo')
  @ApiOperation({
    summary: 'Destaques ou exceções (excecao-orgao, excecao-vara)',
  })
  listarItens(@Param() p: TipoListaParam) {
    return this.service.listarItens(p.tipo);
  }

  @RequirePermission(
    ['diarios-destaques', 'diarios-excecoes-orgaos', 'diarios-excecoes-varas'],
    'create',
  )
  @Post('listas/:tipo')
  criarItem(@Param() p: TipoListaParam, @Body() dto: ItemListaDto) {
    return this.service.gravarItem(p.tipo, dto);
  }

  @RequirePermission(
    ['diarios-destaques', 'diarios-excecoes-orgaos', 'diarios-excecoes-varas'],
    'edit',
  )
  @Put('listas/:tipo/:id')
  alterarItem(@Param() p: ItemListaParam, @Body() dto: ItemListaDto) {
    return this.service.gravarItem(p.tipo, dto, p.id);
  }

  @RequirePermission(
    ['diarios-destaques', 'diarios-excecoes-orgaos', 'diarios-excecoes-varas'],
    'delete',
  )
  @Delete('listas/:tipo/:id')
  removerItem(@Param() p: ItemListaParam) {
    return this.service.removerItem(p.tipo, p.id);
  }
}
