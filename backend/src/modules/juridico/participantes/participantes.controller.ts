/*
 * Pré-participantes e tarefas vinculadas.
 *   - juridico/pre-participantes    partes encontradas nas publicações (menu Processual)
 *   - juridico/tarefas-processo     tarefas disparadas por andamentos (menu Processual)
 *   - juridico/diarios/tarefas      tarefas disparadas por publicações (menu Diários,
 *                                   exige o recurso "Diários")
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
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  RequireFeature,
  RequireModule,
} from 'src/modules/auth/decorators/require-module.decorator';
import { CurrentUser } from 'src/modules/auth/decorators/current-user.decorator';
import { JwtPayload } from 'src/modules/auth/interfaces/jwt-payload.interface';
import {
  ListarPreParticipantesDto,
  PreParticipanteDto,
  ResolverPreParticipanteDto,
  TarefaVinculadaDto,
} from './dto/participantes.dto';
import { PreParticipantesService } from './pre-participantes.service';
import { TarefasVinculadasService } from './tarefas-vinculadas.service';
import { RequirePermission } from 'src/modules/auth/decorators/require-permission.decorator';

@ApiTags('Jurídico - Pré-participantes')
@ApiBearerAuth()
@RequireModule('juridico')
@Controller({ path: 'juridico/pre-participantes', version: '1' })
export class PreParticipantesController {
  constructor(private readonly service: PreParticipantesService) {}

  @Get()
  @ApiOperation({
    summary: 'Listar (pendentes, cadastrados, descartados ou todos)',
  })
  listar(@Query() f: ListarPreParticipantesDto) {
    return this.service.listar(f);
  }

  @RequirePermission('pre-participantes', 'create')
  @Post()
  @ApiOperation({ summary: 'Incluir participante encontrado numa publicação' })
  criar(@Body() dto: PreParticipanteDto) {
    return this.service.criar(dto);
  }

  @RequirePermission('pre-participantes', 'edit')
  @Post(':id/resolver')
  @ApiOperation({
    summary:
      'Cadastrar como cliente, parte contrária, advogado ou advogado contrário',
  })
  resolver(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ResolverPreParticipanteDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.resolver(id, dto, user);
  }

  @RequirePermission('pre-participantes', 'edit')
  @Patch(':id/descartar')
  @ApiOperation({ summary: 'Descartar participante' })
  descartar(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.descartar(id, user);
  }
}

/** Tarefas disparadas pelos andamentos (menu Processual). */
@ApiTags('Jurídico - Tarefas vinculadas')
@ApiBearerAuth()
@RequireModule('juridico')
@Controller({ path: 'juridico/tarefas-processo', version: '1' })
export class TarefasProcessoController {
  constructor(private readonly service: TarefasVinculadasService) {}

  @Get()
  listar() {
    return this.service.listar('processo');
  }

  @Get('fluxos')
  @ApiOperation({ summary: 'Fluxos de tarefas para escolher' })
  fluxos() {
    return this.service.fluxos();
  }

  @RequirePermission('tarefas-processo', 'create')
  @Post()
  criar(@Body() dto: TarefaVinculadaDto, @CurrentUser() user: JwtPayload) {
    return this.service.gravar('processo', dto, user);
  }

  @RequirePermission('tarefas-processo', 'edit')
  @Put(':id')
  alterar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: TarefaVinculadaDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.gravar('processo', dto, user, id);
  }

  @RequirePermission('tarefas-processo', 'delete')
  @Delete(':id')
  remover(@Param('id', ParseIntPipe) id: number) {
    return this.service.remover('processo', id);
  }
}

/** Tarefas disparadas pelas publicações (menu Diários). */
@ApiTags('Jurídico - Tarefas vinculadas')
@ApiBearerAuth()
@RequireModule('juridico')
@RequireFeature('diarios')
@Controller({ path: 'juridico/diarios/tarefas', version: '1' })
export class TarefasPublicacaoController {
  constructor(private readonly service: TarefasVinculadasService) {}

  @Get()
  listar() {
    return this.service.listar('publicacao');
  }

  @Get('fluxos')
  @ApiOperation({ summary: 'Fluxos de tarefas para escolher' })
  fluxos() {
    return this.service.fluxos();
  }

  @RequirePermission('diarios-tarefas', 'create')
  @Post()
  criar(@Body() dto: TarefaVinculadaDto, @CurrentUser() user: JwtPayload) {
    return this.service.gravar('publicacao', dto, user);
  }

  @RequirePermission('diarios-tarefas', 'edit')
  @Put(':id')
  alterar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: TarefaVinculadaDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.gravar('publicacao', dto, user, id);
  }

  @RequirePermission('diarios-tarefas', 'delete')
  @Delete(':id')
  remover(@Param('id', ParseIntPipe) id: number) {
    return this.service.remover('publicacao', id);
  }
}
