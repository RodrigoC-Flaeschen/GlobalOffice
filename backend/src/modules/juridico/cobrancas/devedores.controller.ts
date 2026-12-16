/*
 * Cadastro de devedores (Jurídico › Cobranças/Execuções). Exige o módulo Jurídico e o
 * recurso cobrancas (módulo exclusivo ligado no contrato do cliente).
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
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  RequireFeature,
  RequireModule,
} from 'src/modules/auth/decorators/require-module.decorator';
import { CurrentUser } from 'src/modules/auth/decorators/current-user.decorator';
import { JwtPayload } from 'src/modules/auth/interfaces/jwt-payload.interface';
import { DevedoresService } from './devedores.service';
import {
  AjuizamentoDto,
  DevedorDto,
  DividaDto,
  ListarDevedoresDto,
  UpdateDevedorDto,
} from './dto/devedores.dto';
import { RequirePermission } from 'src/modules/auth/decorators/require-permission.decorator';

@ApiTags('Jurídico - Cobranças')
@ApiBearerAuth()
@RequireModule('juridico')
@RequireFeature('cobrancas')
@Controller({ path: 'juridico/cobrancas/devedores', version: '1' })
export class DevedoresController {
  constructor(private readonly service: DevedoresService) {}

  @Get()
  @ApiOperation({ summary: 'Lista de devedores com filtros' })
  listar(@Query() f: ListarDevedoresDto) {
    return this.service.listar(f);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Devedor com as parcelas da dívida e os acordos' })
  buscar(@Param('id', ParseIntPipe) id: number) {
    return this.service.buscar(id);
  }

  @RequirePermission('devedores-cadastro', 'create')
  @Post()
  @ApiOperation({ summary: 'Incluir devedor' })
  criar(@Body() dto: DevedorDto, @CurrentUser() user: JwtPayload) {
    return this.service.criar(dto, user);
  }

  @RequirePermission('devedores-cadastro', 'edit')
  @Put(':id')
  @ApiOperation({ summary: 'Alterar devedor' })
  atualizar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateDevedorDto,
  ) {
    return this.service.atualizar(id, dto);
  }

  @RequirePermission('devedores-cadastro', 'delete')
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Excluir devedor' })
  remover(@Param('id', ParseIntPipe) id: number) {
    return this.service.remover(id);
  }

  @RequirePermission('devedores-cadastro', 'edit')
  @Post(':id/dividas')
  @ApiOperation({ summary: 'Incluir parcela da dívida' })
  incluirDivida(@Param('id', ParseIntPipe) id: number, @Body() dto: DividaDto) {
    return this.service.incluirDivida(id, dto);
  }

  @RequirePermission('devedores-cadastro', 'edit')
  @Put(':id/dividas/:dividaId')
  @ApiOperation({ summary: 'Alterar parcela da dívida' })
  atualizarDivida(
    @Param('id', ParseIntPipe) id: number,
    @Param('dividaId', ParseIntPipe) dividaId: number,
    @Body() dto: DividaDto,
  ) {
    return this.service.atualizarDivida(id, dividaId, dto);
  }

  @RequirePermission('devedores-cadastro', 'edit')
  @Delete(':id/dividas/:dividaId')
  @ApiOperation({ summary: 'Excluir parcela da dívida' })
  removerDivida(
    @Param('id', ParseIntPipe) id: number,
    @Param('dividaId', ParseIntPipe) dividaId: number,
  ) {
    return this.service.removerDivida(id, dividaId);
  }

  @RequirePermission('devedores-cadastro', 'edit')
  @Post(':id/ajuizamento')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Registrar o ajuizamento (liga ou cria o processo)',
  })
  ajuizar(@Param('id', ParseIntPipe) id: number, @Body() dto: AjuizamentoDto) {
    return this.service.ajuizar(id, dto);
  }

  @RequirePermission('devedores-cadastro', 'edit')
  @Delete(':id/ajuizamento')
  @ApiOperation({ summary: 'Desfazer o vínculo com o processo' })
  desfazerAjuizamento(@Param('id', ParseIntPipe) id: number) {
    return this.service.desfazerAjuizamento(id);
  }

  @Get(':id/planilha')
  @ApiOperation({
    summary: 'Parcelas da dívida para a planilha de cálculo',
  })
  planilha(@Param('id', ParseIntPipe) id: number) {
    return this.service.planilha(id);
  }
}
