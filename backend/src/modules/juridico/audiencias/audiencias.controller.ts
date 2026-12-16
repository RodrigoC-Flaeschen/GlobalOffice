/*
 * AudienciasController — registro e consulta de audiências (Jurídico).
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
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequireModule } from 'src/modules/auth/decorators/require-module.decorator';
import { CurrentUser } from 'src/modules/auth/decorators/current-user.decorator';
import { JwtPayload } from 'src/modules/auth/interfaces/jwt-payload.interface';
import { AudienciasService } from './audiencias.service';
import {
  AgendaAudienciasDto,
  AudienciaDto,
  AvisoAudienciaDto,
  ListarAudienciasDto,
  UpdateAudienciaDto,
} from './dto/audiencia.dto';
import { RequirePermission } from 'src/modules/auth/decorators/require-permission.decorator';

@ApiTags('Jurídico - Audiências')
@ApiBearerAuth()
@RequireModule('juridico')
@Controller({ path: 'juridico/audiencias', version: '1' })
export class AudienciasController {
  constructor(private readonly service: AudienciasService) {}

  @Get()
  @ApiOperation({ summary: 'Listar audiências (filtros e paginação)' })
  listar(@Query() filtro: ListarAudienciasDto) {
    return this.service.listar(filtro);
  }

  // Antes de ':id' para não ser lido como número de audiência.
  @Get('agenda')
  @ApiOperation({ summary: 'Audiências de um período, para a Agenda' })
  agenda(@Query() q: AgendaAudienciasDto) {
    return this.service.agenda(q.de, q.ate);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Audiência com as testemunhas' })
  buscar(@Param('id', ParseIntPipe) id: number) {
    return this.service.buscar(id);
  }

  @RequirePermission('audiencias-registro', 'create')
  @Post()
  @ApiOperation({
    summary: 'Registrar audiência (e avisar por e-mail, se pedido)',
  })
  criar(@Body() dto: AudienciaDto, @CurrentUser() user: JwtPayload) {
    return this.service.criar(dto, user);
  }

  @RequirePermission('audiencias-registro', 'edit')
  @Put(':id')
  atualizar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateAudienciaDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.atualizar(id, dto, user);
  }

  @RequirePermission('audiencias-registro', 'delete')
  @Delete(':id')
  @ApiOperation({ summary: 'Excluir audiência (e o prazo que ela lançou)' })
  remover(@Param('id', ParseIntPipe) id: number) {
    return this.service.remover(id);
  }

  @RequirePermission('audiencias-registro', 'edit')
  @Post(':id/aviso')
  @ApiOperation({ summary: 'Enviar a audiência por e-mail' })
  avisar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AvisoAudienciaDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.avisar(id, dto, user);
  }
}
