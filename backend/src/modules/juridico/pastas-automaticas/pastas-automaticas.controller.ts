/*
 * PastasAutomaticasController — regras de numeração automática da pasta (Jurídico).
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
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequireModule } from 'src/modules/auth/decorators/require-module.decorator';
import { PastasAutomaticasService } from './pastas-automaticas.service';
import {
  CreatePastaAutomaticaDto,
  UpdatePastaAutomaticaDto,
} from './dto/pasta-automatica.dto';

@ApiTags('Jurídico - Pasta automática')
@ApiBearerAuth()
@RequireModule('juridico')
@Controller({ path: 'juridico/pastas-automaticas', version: '1' })
export class PastasAutomaticasController {
  constructor(private readonly service: PastasAutomaticasService) {}

  @Get()
  @ApiOperation({ summary: 'Listar regras de pasta automática' })
  listar() {
    return this.service.listar();
  }

  @Get('previa')
  @ApiOperation({
    summary: 'Próxima pasta da regra padrão (sem gastar o número)',
  })
  previa() {
    return this.service.previa();
  }

  @Post()
  @ApiOperation({ summary: 'Cadastrar regra' })
  criar(@Body() dto: CreatePastaAutomaticaDto) {
    return this.service.criar(dto);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Alterar regra' })
  atualizar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdatePastaAutomaticaDto,
  ) {
    return this.service.atualizar(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Excluir regra (exclusão lógica)' })
  remover(@Param('id', ParseIntPipe) id: number) {
    return this.service.remover(id);
  }
}
