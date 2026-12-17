/*
 * Atualização monetária (Jurídico › Cálculos). Controller explícito (sem herança) para
 * o teste module-coverage enxergar as rotas.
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
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequireModule } from 'src/modules/auth/decorators/require-module.decorator';
import { CurrentUser } from 'src/modules/auth/decorators/current-user.decorator';
import { JwtPayload } from 'src/modules/auth/interfaces/jwt-payload.interface';
import { CalculosService } from './calculos.service';
import { ProcessarCalculoDto, SalvarCalculoDto } from './dto/calculo.dto';
import { RequirePermission } from 'src/modules/auth/decorators/require-permission.decorator';

@ApiTags('Jurídico - Cálculos')
@ApiBearerAuth()
@RequireModule('juridico')
@Controller({ path: 'juridico/calculos', version: '1' })
export class CalculosController {
  constructor(private readonly service: CalculosService) {}

  @Get('indices')
  @ApiOperation({ summary: 'Índices de correção e o último mês publicado' })
  indices() {
    return this.service.listarIndices();
  }

  @Post('processar')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Processar a atualização monetária (não grava)' })
  processar(@Body() dto: ProcessarCalculoDto) {
    return this.service.processar(dto);
  }

  @Get()
  @ApiOperation({ summary: 'Cálculos salvos (recuperar cálculos anteriores)' })
  listar() {
    return this.service.listar();
  }

  @Get(':id')
  buscar(@Param('id', ParseIntPipe) id: number) {
    return this.service.buscar(id);
  }

  @RequirePermission('atualizacao-monetaria', 'create')
  @Post()
  @ApiOperation({ summary: 'Salvar os parâmetros do cálculo' })
  salvar(@Body() dto: SalvarCalculoDto, @CurrentUser() user: JwtPayload) {
    return this.service.salvar(dto, user);
  }

  @RequirePermission('atualizacao-monetaria', 'edit')
  @Put(':id')
  atualizar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SalvarCalculoDto,
  ) {
    return this.service.atualizar(id, dto);
  }

  @RequirePermission('atualizacao-monetaria', 'delete')
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remover(@Param('id', ParseIntPipe) id: number) {
    return this.service.remover(id);
  }
}
