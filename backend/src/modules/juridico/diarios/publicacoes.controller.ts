/*
 * PublicacoesController — Gestor e Consulta de publicações (Jurídico, Diários).
 * Exige o módulo Jurídico e o recurso "Diários" ligado no cadastro do cliente.
 */
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  RequireFeature,
  RequireModule,
} from 'src/modules/auth/decorators/require-module.decorator';
import { CurrentUser } from 'src/modules/auth/decorators/current-user.decorator';
import { JwtPayload } from 'src/modules/auth/interfaces/jwt-payload.interface';
import { PublicacoesService } from './publicacoes.service';
import {
  EncaminharDto,
  FiltroPublicacoesDto,
  LidaDto,
  ListarPublicacoesDto,
  PublicacaoDto,
  StatusDto,
  StatusEmBlocoDto,
  VincularProcessoDto,
} from './dto/diarios.dto';
import { RequirePermission } from 'src/modules/auth/decorators/require-permission.decorator';

@ApiTags('Jurídico - Publicações')
@ApiBearerAuth()
@RequireModule('juridico')
@RequireFeature('diarios')
@Controller({ path: 'juridico/publicacoes', version: '1' })
export class PublicacoesController {
  constructor(private readonly service: PublicacoesService) {}

  @Get()
  @ApiOperation({ summary: 'Listar publicações (fila, filtros e paginação)' })
  listar(@Query() filtro: ListarPublicacoesDto) {
    return this.service.listar(filtro);
  }

  // Rotas fixas antes de ':id'.
  @Get('filas')
  @ApiOperation({ summary: 'Quantidade em cada fila do Gestor' })
  filas(@Query() filtro: FiltroPublicacoesDto) {
    return this.service.filas(filtro);
  }

  @Get('totais')
  @ApiOperation({ summary: 'Totalização diária (por dia e por diário)' })
  totais(@Query() filtro: FiltroPublicacoesDto) {
    return this.service.totais(filtro);
  }

  @Get('opcoes')
  @ApiOperation({ summary: 'Diários, órgãos, varas e advogados já capturados' })
  opcoes() {
    return this.service.opcoes();
  }

  @RequirePermission(['diarios-gestor', 'diarios-publicacoes'], 'edit')
  @Post('status')
  @ApiOperation({
    summary: 'Marcação em bloco (analisadas, conferidas ou baixadas)',
  })
  statusEmBloco(
    @Body() dto: StatusEmBlocoDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.statusEmBloco(dto.ids, dto.status, user);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Publicação com o texto e as ocorrências' })
  buscar(@Param('id', ParseIntPipe) id: number) {
    return this.service.buscar(id);
  }

  @RequirePermission(['diarios-gestor', 'diarios-publicacoes'], 'create')
  @Post()
  @ApiOperation({ summary: 'Incluir publicação à mão' })
  criar(@Body() dto: PublicacaoDto, @CurrentUser() user: JwtPayload) {
    return this.service.criar(dto, user);
  }

  @RequirePermission(['diarios-gestor', 'diarios-publicacoes'], 'edit')
  @Patch(':id/status')
  status(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: StatusDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.status(id, dto.status, user);
  }

  @RequirePermission(['diarios-gestor', 'diarios-publicacoes'], 'edit')
  @Patch(':id/lida')
  lida(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: LidaDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.lida(id, dto.lida, user);
  }

  @RequirePermission(['diarios-gestor', 'diarios-publicacoes'], 'edit')
  @Patch(':id/processo')
  @ApiOperation({ summary: 'Vincular a publicação a um processo cadastrado' })
  vincular(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: VincularProcessoDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.vincular(id, dto.processoId, user);
  }

  @RequirePermission(['diarios-gestor', 'diarios-publicacoes'], 'edit')
  @Post(':id/encaminhar')
  @ApiOperation({ summary: 'Encaminhar a publicação por e-mail' })
  encaminhar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: EncaminharDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.encaminhar(id, dto, user);
  }

  @RequirePermission(['diarios-gestor', 'diarios-publicacoes'], 'delete')
  @Delete(':id')
  @ApiOperation({ summary: 'Excluir publicação incluída à mão' })
  remover(@Param('id', ParseIntPipe) id: number) {
    return this.service.remover(id);
  }
}
