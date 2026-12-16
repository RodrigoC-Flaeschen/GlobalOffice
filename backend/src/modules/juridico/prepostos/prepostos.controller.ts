/*
 * PrepostosController — cadastro de prepostos (Jurídico, Audiências).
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
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RequireModule } from 'src/modules/auth/decorators/require-module.decorator';
import { PrepostosService } from './prepostos.service';
import {
  ListarPrepostosDto,
  PrepostoDto,
  UpdatePrepostoDto,
} from './dto/preposto.dto';

@ApiTags('Jurídico - Prepostos')
@ApiBearerAuth()
@RequireModule('juridico')
@Controller({ path: 'juridico/prepostos', version: '1' })
export class PrepostosController {
  constructor(private readonly service: PrepostosService) {}

  @Get()
  listar(@Query() filtro: ListarPrepostosDto) {
    return this.service.listar(filtro);
  }

  @Get(':id')
  buscar(@Param('id', ParseIntPipe) id: number) {
    return this.service.buscar(id);
  }

  @Post()
  criar(@Body() dto: PrepostoDto) {
    return this.service.criar(dto);
  }

  @Put(':id')
  atualizar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdatePrepostoDto,
  ) {
    return this.service.atualizar(id, dto);
  }

  @Delete(':id')
  remover(@Param('id', ParseIntPipe) id: number) {
    return this.service.remover(id);
  }
}
