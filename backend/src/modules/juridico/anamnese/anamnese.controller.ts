/*
 * Anamnese Jurídica (Jurídico › IA). Exige o módulo Jurídico e o recurso anamnese_ia.
 * Controller explícito (sem herança) para o teste module-coverage enxergar as rotas.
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
import {
  RequireFeature,
  RequireModule,
} from 'src/modules/auth/decorators/require-module.decorator';
import { CurrentUser } from 'src/modules/auth/decorators/current-user.decorator';
import { JwtPayload } from 'src/modules/auth/interfaces/jwt-payload.interface';
import { AnamneseService } from './anamnese.service';
import { ConsultarIaDto, SalvarAnamneseDto } from './dto/anamnese.dto';
import { RequirePermission } from 'src/modules/auth/decorators/require-permission.decorator';

@ApiTags('Jurídico - Anamnese')
@ApiBearerAuth()
@RequireModule('juridico')
@RequireFeature('anamnese_ia')
@Controller({ path: 'juridico/anamnese', version: '1' })
export class AnamneseController {
  constructor(private readonly service: AnamneseService) {}

  @Get('campos')
  @ApiOperation({ summary: 'Abas e campos da anamnese (rótulos e opções)' })
  campos() {
    return this.service.campos();
  }

  @Get('ias')
  @ApiOperation({
    summary: 'IAs disponíveis (com chave cadastrada pela Qualidata)',
  })
  ias() {
    return this.service.ias();
  }

  @Post('consultar')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Enviar o caso à IA escolhida' })
  consultar(@Body() dto: ConsultarIaDto) {
    return this.service.consultar(dto);
  }

  @Get()
  @ApiOperation({ summary: 'Consultas salvas' })
  listar() {
    return this.service.listar();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Recuperar uma consulta' })
  buscar(@Param('id', ParseIntPipe) id: number) {
    return this.service.buscar(id);
  }

  @RequirePermission('anamnese', 'create')
  @Post()
  @ApiOperation({ summary: 'Salvar consulta' })
  salvar(@Body() dto: SalvarAnamneseDto, @CurrentUser() user: JwtPayload) {
    return this.service.salvar(dto, user);
  }

  @RequirePermission('anamnese', 'edit')
  @Put(':id')
  @ApiOperation({ summary: 'Atualizar consulta' })
  atualizar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SalvarAnamneseDto,
  ) {
    return this.service.atualizar(id, dto);
  }

  @RequirePermission('anamnese', 'delete')
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Excluir consulta' })
  remover(@Param('id', ParseIntPipe) id: number) {
    return this.service.remover(id);
  }
}
