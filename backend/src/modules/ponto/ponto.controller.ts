/*
 * Controle de ponto (Administrativo) — /v1/ponto
 * Registrar o próprio ponto e ver as próprias batidas: qualquer usuário do Administrativo.
 * Grades, configuração, ajustes e abonos: conforme o perfil de acesso.
 */
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequireModule } from '../auth/decorators/require-module.decorator';
import { RequirePermission } from '../auth/decorators/require-permission.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { PontoService } from './ponto.service';
import {
  AbonoDto,
  AlterarBatidaDto,
  ConfigPontoDto,
  GradeDto,
  IncluirBatidaDto,
  PeriodoPontoDto,
  RegistrarPontoDto,
  SituacaoBatidaDto,
} from './dto';

@ApiTags('Controle de ponto')
@ApiBearerAuth()
@RequireModule('administrativo')
@Controller({ path: 'ponto', version: '1' })
export class PontoController {
  constructor(private readonly service: PontoService) {}

  // ── Próprio ponto ──
  @Post('registrar')
  @ApiOperation({ summary: 'Registra a batida de ponto de quem está logado' })
  registrar(@CurrentUser() user: JwtPayload, @Body() dto: RegistrarPontoDto) {
    return this.service.registrar(user, dto);
  }

  @Get('hoje')
  @ApiOperation({ summary: 'Batidas de hoje de quem está logado' })
  hoje(@CurrentUser() user: JwtPayload) {
    return this.service.hoje(user);
  }

  @Get('acesso')
  @ApiOperation({ summary: 'Diz se o usuário vê o ponto de todos (gestor)' })
  async acesso(@CurrentUser() user: JwtPayload) {
    return { verTodos: await this.service.podeVerTodos(user) };
  }

  // ── Consulta (o próprio; o de outros só para o gestor) ──
  @Get('registros')
  @ApiOperation({ summary: 'Batidas do período' })
  registros(@CurrentUser() user: JwtPayload, @Query() filtro: PeriodoPontoDto) {
    return this.service.listarRegistros(user, filtro);
  }

  @Get('folha')
  @ApiOperation({ summary: 'Folha de ponto do período' })
  folha(@CurrentUser() user: JwtPayload, @Query() filtro: PeriodoPontoDto) {
    return this.service.folha(user, filtro);
  }

  // ── Ajustes e abonos (gestor) ──
  @Get('pendentes')
  @RequirePermission('ponto-ajustes', 'view')
  @ApiOperation({ summary: 'Batidas esperando autorização' })
  pendentes(@CurrentUser() user: JwtPayload) {
    return this.service.pendentes(user);
  }

  @Post('registros')
  @RequirePermission('ponto-ajustes', 'create')
  @ApiOperation({ summary: 'Inclui uma batida (ajuste)' })
  incluir(@CurrentUser() user: JwtPayload, @Body() dto: IncluirBatidaDto) {
    return this.service.incluirBatida(user, dto);
  }

  @Put('registros/:id')
  @RequirePermission('ponto-ajustes', 'edit')
  @ApiOperation({ summary: 'Altera a hora de uma batida (ajuste)' })
  alterar(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AlterarBatidaDto,
  ) {
    return this.service.alterarBatida(user, id, dto);
  }

  @Put('registros/:id/situacao')
  @RequirePermission('ponto-ajustes', 'edit')
  @ApiOperation({ summary: 'Autoriza ou recusa uma batida pendente' })
  situacao(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SituacaoBatidaDto,
  ) {
    return this.service.decidirPendente(user, id, dto.situacao);
  }

  @Delete('registros/:id')
  @RequirePermission('ponto-ajustes', 'delete')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Exclui uma batida' })
  excluir(@Param('id', ParseIntPipe) id: number) {
    return this.service.excluirBatida(id);
  }

  @Post('abonos')
  @RequirePermission('ponto-ajustes', 'create')
  @ApiOperation({ summary: 'Abona um turno' })
  abonar(@CurrentUser() user: JwtPayload, @Body() dto: AbonoDto) {
    return this.service.abonar(user, dto);
  }

  @Delete('abonos/:id')
  @RequirePermission('ponto-ajustes', 'delete')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Desfaz um abono' })
  excluirAbono(@Param('id', ParseIntPipe) id: number) {
    return this.service.excluirAbono(id);
  }

  // ── Grades de horários ──
  @Get('grades')
  @ApiOperation({ summary: 'Grades de horários' })
  grades() {
    return this.service.listarGrades();
  }

  @Post('grades')
  @RequirePermission('grade-horarios', 'create')
  @ApiOperation({ summary: 'Cria uma grade de horários' })
  criarGrade(@Body() dto: GradeDto) {
    return this.service.gravarGrade(null, dto);
  }

  @Put('grades/:id')
  @RequirePermission('grade-horarios', 'edit')
  @ApiOperation({ summary: 'Altera uma grade de horários' })
  alterarGrade(@Param('id', ParseIntPipe) id: number, @Body() dto: GradeDto) {
    return this.service.gravarGrade(id, dto);
  }

  @Delete('grades/:id')
  @RequirePermission('grade-horarios', 'delete')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Exclui uma grade que nenhum usuário usa' })
  excluirGrade(@Param('id', ParseIntPipe) id: number) {
    return this.service.excluirGrade(id);
  }

  // ── Configuração ──
  @Get('config')
  @ApiOperation({ summary: 'Configurações de ponto' })
  config() {
    return this.service.config();
  }

  @Put('config')
  @RequirePermission('ponto-config', 'edit')
  @ApiOperation({ summary: 'Grava as configurações de ponto' })
  gravarConfig(@Body() dto: ConfigPontoDto) {
    return this.service.gravarConfig(dto);
  }
}
