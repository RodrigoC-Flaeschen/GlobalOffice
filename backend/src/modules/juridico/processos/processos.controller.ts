/*
 * ProcessosController — cadastro e consulta de processos (Jurídico).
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
import {
  ApiBearerAuth,
  ApiOperation,
  ApiProperty,
  ApiPropertyOptional,
  ApiTags,
  PartialType,
} from '@nestjs/swagger';
import { IsBoolean, IsDateString, IsOptional } from 'class-validator';
import { RequireModule } from 'src/modules/auth/decorators/require-module.decorator';
import { CurrentUser } from 'src/modules/auth/decorators/current-user.decorator';
import { JwtPayload } from 'src/modules/auth/interfaces/jwt-payload.interface';
import { ProcessosService } from './processos.service';
import {
  AdvogadoProcessoDto,
  ListarProcessosDto,
  ParteDto,
  ProcessoDto,
  SalvarConfigCamposDto,
  UpdateParteDto,
  UpdateProcessoDto,
} from './dto/processo.dto';
import { RequirePermission } from 'src/modules/auth/decorators/require-permission.decorator';

class EncerramentoDto {
  @ApiProperty() @IsBoolean() encerrado: boolean;
  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString({ strict: true })
  data?: string;
}
class CapturaDto {
  @ApiProperty() @IsBoolean() capturaRobo: boolean;
}
class UpdateAdvogadoProcessoDto extends PartialType(AdvogadoProcessoDto) {}

@ApiTags('Jurídico - Processos')
@ApiBearerAuth()
@RequireModule('juridico')
@Controller({ path: 'juridico/processos', version: '1' })
export class ProcessosController {
  constructor(private readonly service: ProcessosService) {}

  @Get()
  @ApiOperation({ summary: 'Listar processos (filtros e paginação)' })
  listar(@Query() filtro: ListarProcessosDto) {
    return this.service.listar(filtro);
  }

  // Antes de ':id' para não ser lido como um número de processo.
  @Get('config-campos')
  @ApiOperation({ summary: 'Rótulos e visibilidade dos campos do cadastro' })
  configCampos() {
    return this.service.configCampos();
  }

  @RequirePermission('processos-cadastro', 'edit')
  @Put('config-campos')
  @ApiOperation({ summary: 'Salvar rótulos e visibilidade (só administrador)' })
  salvarConfigCampos(
    @Body() dto: SalvarConfigCamposDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.salvarConfigCampos(dto, user);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Processo com partes e advogados' })
  buscar(@Param('id', ParseIntPipe) id: number) {
    return this.service.buscar(id);
  }

  @RequirePermission('processos-cadastro', 'create')
  @Post()
  @ApiOperation({ summary: 'Cadastrar processo' })
  criar(@Body() dto: ProcessoDto) {
    return this.service.criar(dto);
  }

  @RequirePermission('processos-cadastro', 'edit')
  @Put(':id')
  @ApiOperation({ summary: 'Alterar processo (dados ou valores)' })
  atualizar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateProcessoDto,
  ) {
    return this.service.atualizar(id, dto);
  }

  @RequirePermission('processos-cadastro', 'delete')
  @Delete(':id')
  @ApiOperation({ summary: 'Excluir processo (exclusão lógica)' })
  remover(@Param('id', ParseIntPipe) id: number) {
    return this.service.remover(id);
  }

  @RequirePermission('processos-cadastro', 'edit')
  @Patch(':id/encerramento')
  @ApiOperation({ summary: 'Encerrar (desativar) ou reabrir o processo' })
  encerrar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: EncerramentoDto,
  ) {
    return this.service.encerrar(id, dto.encerrado, dto.data);
  }

  @RequirePermission('processos-cadastro', 'edit')
  @Patch(':id/captura')
  @ApiOperation({ summary: 'Marcar ou desmarcar a atualização pelo robô' })
  captura(@Param('id', ParseIntPipe) id: number, @Body() dto: CapturaDto) {
    return this.service.marcarCaptura(id, dto.capturaRobo);
  }

  @RequirePermission('processos-cadastro', 'edit')
  @Post(':id/partes')
  @ApiOperation({ summary: 'Incluir cliente ou parte contrária' })
  adicionarParte(@Param('id', ParseIntPipe) id: number, @Body() dto: ParteDto) {
    return this.service.adicionarParte(id, dto);
  }

  @RequirePermission('processos-cadastro', 'edit')
  @Put(':id/partes/:parteId')
  @ApiOperation({ summary: 'Alterar participante' })
  atualizarParte(
    @Param('id', ParseIntPipe) id: number,
    @Param('parteId', ParseIntPipe) parteId: number,
    @Body() dto: UpdateParteDto,
  ) {
    return this.service.atualizarParte(id, parteId, dto);
  }

  @RequirePermission('processos-cadastro', 'edit')
  @Delete(':id/partes/:parteId')
  @ApiOperation({ summary: 'Tirar participante do processo' })
  removerParte(
    @Param('id', ParseIntPipe) id: number,
    @Param('parteId', ParseIntPipe) parteId: number,
  ) {
    return this.service.removerParte(id, parteId);
  }

  @RequirePermission('processos-cadastro', 'edit')
  @Post(':id/advogados')
  @ApiOperation({ summary: 'Incluir advogado no processo' })
  adicionarAdvogado(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AdvogadoProcessoDto,
  ) {
    return this.service.adicionarAdvogado(id, dto);
  }

  @RequirePermission('processos-cadastro', 'edit')
  @Put(':id/advogados/:vinculoId')
  @ApiOperation({ summary: 'Alterar a classificação do advogado no processo' })
  atualizarAdvogado(
    @Param('id', ParseIntPipe) id: number,
    @Param('vinculoId', ParseIntPipe) vinculoId: number,
    @Body() dto: UpdateAdvogadoProcessoDto,
  ) {
    return this.service.atualizarAdvogado(id, vinculoId, dto);
  }

  @RequirePermission('processos-cadastro', 'edit')
  @Delete(':id/advogados/:vinculoId')
  @ApiOperation({ summary: 'Tirar advogado do processo' })
  removerAdvogado(
    @Param('id', ParseIntPipe) id: number,
    @Param('vinculoId', ParseIntPipe) vinculoId: number,
  ) {
    return this.service.removerAdvogado(id, vinculoId);
  }
}
