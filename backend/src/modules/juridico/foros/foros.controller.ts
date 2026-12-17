/*
 * ForosController — cadastro e consulta de foros (Jurídico).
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
import { ForosService } from './foros.service';
import { CreateForoDto, ListarForosDto, UpdateForoDto } from './dto/foro.dto';
import { RequirePermission } from 'src/modules/auth/decorators/require-permission.decorator';

@ApiTags('Jurídico - Foros')
@ApiBearerAuth()
@RequireModule('juridico')
@Controller({ path: 'juridico/foros', version: '1' })
export class ForosController {
  constructor(private readonly service: ForosService) {}

  @Get()
  @ApiOperation({ summary: 'Listar foros (com filtros e paginação)' })
  listar(@Query() filtro: ListarForosDto) {
    return this.service.listar(filtro);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detalhe de um foro' })
  buscar(@Param('id', ParseIntPipe) id: number) {
    return this.service.buscar(id);
  }

  @RequirePermission('foros-cadastro', 'create')
  @Post()
  @ApiOperation({ summary: 'Cadastrar foro' })
  criar(@Body() dto: CreateForoDto) {
    return this.service.criar(dto);
  }

  @RequirePermission('foros-cadastro', 'edit')
  @Put(':id')
  @ApiOperation({ summary: 'Alterar foro' })
  atualizar(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateForoDto) {
    return this.service.atualizar(id, dto);
  }

  @RequirePermission('foros-cadastro', 'delete')
  @Delete(':id')
  @ApiOperation({ summary: 'Excluir foro (exclusão lógica)' })
  remover(@Param('id', ParseIntPipe) id: number) {
    return this.service.remover(id);
  }
}
