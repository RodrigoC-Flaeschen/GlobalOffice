/*
 * Financeiro do processo (Jurídico): lançamentos do Financeiro jurídico e acordos.
 * Dois controllers explícitos (sem herança) para o teste module-coverage enxergar as rotas.
 */
import {
  BadRequestException,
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
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { documentUploadOptions, sendUploadedFile } from 'src/common/upload';
import { RequireModule } from 'src/modules/auth/decorators/require-module.decorator';
import { CurrentUser } from 'src/modules/auth/decorators/current-user.decorator';
import { JwtPayload } from 'src/modules/auth/interfaces/jwt-payload.interface';
import { LancamentosService } from './lancamentos.service';
import { AcordosService, PASTA_SENTENCAS } from './acordos.service';
import {
  AcordoDto,
  AndamentoAcordoDto,
  LancamentoDto,
  ListarAcordosDto,
  ListarLancamentosDto,
  PagamentoParcelaDto,
  UpdateAcordoDto,
  UpdateLancamentoDto,
} from './dto/financeiro-processo.dto';
import { RequirePermission } from 'src/modules/auth/decorators/require-permission.decorator';

@ApiTags('Jurídico - Financeiro do processo')
@ApiBearerAuth()
@RequireModule('juridico')
@Controller({ path: 'juridico/lancamentos', version: '1' })
export class LancamentosController {
  constructor(private readonly service: LancamentosService) {}

  @Get()
  @ApiOperation({ summary: 'Lançamentos do processo, com saldo e totais' })
  listar(@Query() q: ListarLancamentosDto) {
    return this.service.listar(q.processoId);
  }

  @RequirePermission('financeiro-juridico', 'create')
  @Post()
  criar(@Body() dto: LancamentoDto, @CurrentUser() user: JwtPayload) {
    return this.service.criar(dto, user);
  }

  @RequirePermission('financeiro-juridico', 'edit')
  @Put(':id')
  atualizar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateLancamentoDto,
  ) {
    return this.service.atualizar(id, dto);
  }

  @RequirePermission('financeiro-juridico', 'delete')
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remover(@Param('id', ParseIntPipe) id: number) {
    return this.service.remover(id);
  }
}

@ApiTags('Jurídico - Acordos')
@ApiBearerAuth()
@RequireModule('juridico')
@Controller({ path: 'juridico/acordos', version: '1' })
export class AcordosController {
  constructor(private readonly service: AcordosService) {}

  @Get()
  @ApiOperation({ summary: 'Listar acordos (filtros e paginação)' })
  listar(@Query() filtro: ListarAcordosDto) {
    return this.service.listar(filtro);
  }

  // Antes de ':id' para não ser lido como número de acordo.
  @Get('opcoes')
  @ApiOperation({ summary: 'Itens das listas da janela do acordo' })
  opcoes() {
    return this.service.opcoes();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Acordo com parcelas e andamentos' })
  buscar(@Param('id', ParseIntPipe) id: number) {
    return this.service.buscar(id);
  }

  @RequirePermission(['acordos-cadastro', 'devedores-cadastro'], 'create')
  @Post()
  @ApiOperation({
    summary: 'Registrar acordo (e gerar as parcelas no Financeiro)',
  })
  criar(@Body() dto: AcordoDto, @CurrentUser() user: JwtPayload) {
    return this.service.criar(dto, user);
  }

  @RequirePermission('acordos-cadastro', 'edit')
  @Put(':id')
  atualizar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateAcordoDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.atualizar(id, dto, user);
  }

  @RequirePermission('acordos-cadastro', 'delete')
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Excluir acordo (e a receita gerada, se nada foi pago)',
  })
  remover(@Param('id', ParseIntPipe) id: number) {
    return this.service.remover(id);
  }

  @Get(':id/parcelas')
  parcelas(@Param('id', ParseIntPipe) id: number) {
    return this.service.parcelas(id);
  }

  @RequirePermission('acordos-cadastro', 'edit')
  @Post(':id/parcelas/:parcelaId/pagamento')
  @ApiOperation({ summary: 'Registrar o pagamento de uma parcela' })
  pagar(
    @Param('id', ParseIntPipe) id: number,
    @Param('parcelaId', ParseIntPipe) parcelaId: number,
    @Body() dto: PagamentoParcelaDto,
  ) {
    return this.service.pagar(id, parcelaId, dto);
  }

  @RequirePermission('acordos-cadastro', 'edit')
  @Delete(':id/parcelas/:parcelaId/pagamento')
  @ApiOperation({ summary: 'Estornar o pagamento de uma parcela' })
  estornar(
    @Param('id', ParseIntPipe) id: number,
    @Param('parcelaId', ParseIntPipe) parcelaId: number,
  ) {
    return this.service.estornar(id, parcelaId);
  }

  @Get(':id/andamentos')
  andamentos(@Param('id', ParseIntPipe) id: number) {
    return this.service.listarAndamentos(id);
  }

  @RequirePermission('acordos-cadastro', 'edit')
  @Post(':id/andamentos')
  criarAndamento(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AndamentoAcordoDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.criarAndamento(id, dto, user);
  }

  @RequirePermission('acordos-cadastro', 'edit')
  @Delete(':id/andamentos/:andamentoId')
  @HttpCode(HttpStatus.NO_CONTENT)
  removerAndamento(
    @Param('id', ParseIntPipe) id: number,
    @Param('andamentoId', ParseIntPipe) andamentoId: number,
  ) {
    return this.service.removerAndamento(id, andamentoId);
  }

  @RequirePermission('acordos-cadastro', 'edit')
  @Post(':id/sentenca')
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Anexar a sentença de homologação' })
  @UseInterceptors(
    FileInterceptor('arquivo', documentUploadOptions(PASTA_SENTENCAS)),
  )
  anexarSentenca(
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (!file) throw new BadRequestException('Selecione um arquivo.');
    return this.service.anexarSentenca(id, file);
  }

  @Get(':id/sentenca')
  @ApiOperation({ summary: 'Abrir a sentença de homologação' })
  async sentenca(@Param('id', ParseIntPipe) id: number, @Res() res: Response) {
    const { path, mime, nome } = await this.service.sentenca(id);
    sendUploadedFile(res, path, { nome, mime, inline: true });
  }

  @RequirePermission('acordos-cadastro', 'edit')
  @Delete(':id/sentenca')
  @HttpCode(HttpStatus.NO_CONTENT)
  removerSentenca(@Param('id', ParseIntPipe) id: number) {
    return this.service.removerSentenca(id);
  }
}
