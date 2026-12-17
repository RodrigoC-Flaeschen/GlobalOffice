/*
 * PrazosController — prazos judiciais (Jurídico).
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
import { RequireModule } from 'src/modules/auth/decorators/require-module.decorator';
import { CurrentUser } from 'src/modules/auth/decorators/current-user.decorator';
import { JwtPayload } from 'src/modules/auth/interfaces/jwt-payload.interface';
import { PrazosService } from './prazos.service';
import {
  AgendaPrazosDto,
  AvisoPrazoDto,
  CalcularPrazoDto,
  CumprimentoDto,
  ListarPrazosDto,
  PrazoDto,
  UpdatePrazoDto,
} from './dto/prazo.dto';
import { RequirePermission } from 'src/modules/auth/decorators/require-permission.decorator';

@ApiTags('Jurídico - Prazos')
@ApiBearerAuth()
@RequireModule('juridico')
@Controller({ path: 'juridico/prazos', version: '1' })
export class PrazosController {
  constructor(private readonly service: PrazosService) {}

  @Get()
  @ApiOperation({ summary: 'Listar prazos (filtros e paginação)' })
  listar(@Query() filtro: ListarPrazosDto) {
    return this.service.listar(filtro);
  }

  // Antes de ':id' para não serem lidos como número de prazo.
  @Get('calcular')
  @ApiOperation({ summary: 'Prazo fatal: data inicial + dias úteis' })
  calcular(@Query() q: CalcularPrazoDto) {
    return this.service.calcular(q.dataInicial, q.dias);
  }

  @Get('agenda')
  @ApiOperation({ summary: 'Prazos de um período, para a Agenda' })
  agenda(@Query() q: AgendaPrazosDto) {
    return this.service.agenda(q.de, q.ate);
  }

  @Get(':id')
  buscar(@Param('id', ParseIntPipe) id: number) {
    return this.service.buscar(id);
  }

  @RequirePermission('prazos-cadastro', 'create')
  @Post()
  @ApiOperation({ summary: 'Incluir prazo (e avisar por e-mail, se pedido)' })
  criar(@Body() dto: PrazoDto, @CurrentUser() user: JwtPayload) {
    return this.service.criar(dto, user);
  }

  @RequirePermission('prazos-cadastro', 'edit')
  @Put(':id')
  atualizar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdatePrazoDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.atualizar(id, dto, user);
  }

  @RequirePermission(['prazos-cadastro', 'prazos-consulta'], 'edit')
  @Patch(':id/cumprimento')
  @ApiOperation({ summary: 'Marcar como cumprido, ou voltar para em aberto' })
  cumprimento(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CumprimentoDto,
  ) {
    return this.service.cumprimento(id, dto);
  }

  @RequirePermission('prazos-cadastro', 'delete')
  @Delete(':id')
  remover(@Param('id', ParseIntPipe) id: number) {
    return this.service.remover(id);
  }

  @RequirePermission('prazos-cadastro', 'edit')
  @Post(':id/aviso')
  @ApiOperation({ summary: 'Enviar o prazo por e-mail' })
  avisar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AvisoPrazoDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.avisar(id, dto, user);
  }
}
