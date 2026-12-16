/*
 * AndamentosController — andamentos do processo (Jurídico).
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
import { AndamentosService } from './andamentos.service';
import {
  AndamentoDto,
  AvisoAndamentoDto,
  ListarAndamentosDto,
  UpdateAndamentoDto,
} from './dto/andamento.dto';
import { RequirePermission } from 'src/modules/auth/decorators/require-permission.decorator';

@ApiTags('Jurídico - Andamentos')
@ApiBearerAuth()
@RequireModule('juridico')
@Controller({ path: 'juridico/andamentos', version: '1' })
export class AndamentosController {
  constructor(private readonly service: AndamentosService) {}

  @Get()
  @ApiOperation({
    summary: 'Andamentos de um processo (mais recentes primeiro)',
  })
  listar(@Query() filtro: ListarAndamentosDto) {
    return this.service.listar(filtro);
  }

  @Get(':id')
  buscar(@Param('id', ParseIntPipe) id: number) {
    return this.service.buscar(id);
  }

  @RequirePermission('andamentos', 'create')
  @Post()
  @ApiOperation({
    summary: 'Incluir andamento (e avisar por e-mail, se pedido)',
  })
  criar(@Body() dto: AndamentoDto, @CurrentUser() user: JwtPayload) {
    return this.service.criar(dto, user);
  }

  @RequirePermission('andamentos', 'edit')
  @Put(':id')
  atualizar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateAndamentoDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.atualizar(id, dto, user);
  }

  @RequirePermission('andamentos', 'delete')
  @Delete(':id')
  remover(@Param('id', ParseIntPipe) id: number) {
    return this.service.remover(id);
  }

  @RequirePermission('andamentos', 'edit')
  @Post(':id/aviso')
  @ApiOperation({ summary: 'Enviar o andamento por e-mail' })
  avisar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AvisoAndamentoDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.avisar(id, dto, user);
  }
}
