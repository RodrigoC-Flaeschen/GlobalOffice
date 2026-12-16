/*
 * Contratos de honorários (Jurídico): cadastro, situação, documento, geração de
 * parcelas e boletos, e a manutenção das parcelas. Controller explícito (sem herança)
 * para o teste module-coverage enxergar as rotas.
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
  Patch,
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
import { PagamentoParcelaDto } from '../financeiro/dto/financeiro-processo.dto';
import { HonorariosService, PASTA_CONTRATOS } from './honorarios.service';
import {
  ContratoHonorariosDto,
  EditarParcelaHonorariosDto,
  ListarContratosDto,
  ListarParcelasHonorariosDto,
  StatusContratoDto,
  UpdateContratoHonorariosDto,
} from './dto/honorarios.dto';

@ApiTags('Jurídico - Contratos de honorários')
@ApiBearerAuth()
@RequireModule('juridico')
@Controller({ path: 'juridico/honorarios', version: '1' })
export class HonorariosController {
  constructor(private readonly service: HonorariosService) {}

  @Get('opcoes')
  @ApiOperation({ summary: 'Listas da janela do contrato' })
  opcoes(@CurrentUser() user: JwtPayload) {
    return this.service.opcoes(user);
  }

  // ─── Parcelas (telas de consulta e de parcelas) ────────────────────────────

  @Get('parcelas')
  @ApiOperation({ summary: 'Parcelas dos contratos, uma linha por parcela' })
  listarParcelas(@Query() q: ListarParcelasHonorariosDto) {
    return this.service.listarParcelas(q);
  }

  @Put('parcelas/:parcelaId')
  @ApiOperation({ summary: 'Mudar o valor e o vencimento da parcela' })
  editarParcela(
    @Param('parcelaId', ParseIntPipe) parcelaId: number,
    @Body() dto: EditarParcelaHonorariosDto,
  ) {
    return this.service.editarParcela(parcelaId, dto);
  }

  @Delete('parcelas/:parcelaId')
  @HttpCode(HttpStatus.NO_CONTENT)
  removerParcela(@Param('parcelaId', ParseIntPipe) parcelaId: number) {
    return this.service.removerParcela(parcelaId);
  }

  @Post('parcelas/:parcelaId/pagamento')
  @ApiOperation({ summary: 'Quitar a parcela' })
  pagar(
    @Param('parcelaId', ParseIntPipe) parcelaId: number,
    @Body() dto: PagamentoParcelaDto,
  ) {
    return this.service.pagar(parcelaId, dto);
  }

  @Delete('parcelas/:parcelaId/pagamento')
  @ApiOperation({ summary: 'Estornar o pagamento da parcela' })
  estornar(@Param('parcelaId', ParseIntPipe) parcelaId: number) {
    return this.service.estornar(parcelaId);
  }

  @Post('parcelas/:parcelaId/boleto')
  @ApiOperation({ summary: 'Gerar o boleto da parcela (exige o Financeiro)' })
  gerarBoletoDaParcela(
    @Param('parcelaId', ParseIntPipe) parcelaId: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.gerarBoletoDaParcela(parcelaId, user);
  }

  // ─── Contratos ─────────────────────────────────────────────────────────────

  @Get()
  listar(@Query() q: ListarContratosDto) {
    return this.service.listar(q);
  }

  @Get(':id')
  buscar(@Param('id', ParseIntPipe) id: number) {
    return this.service.buscar(id);
  }

  @Post()
  criar(@Body() dto: ContratoHonorariosDto, @CurrentUser() user: JwtPayload) {
    return this.service.criar(dto, user);
  }

  @Put(':id')
  atualizar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateContratoHonorariosDto,
  ) {
    return this.service.atualizar(id, dto);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Ativar, encerrar, suspender ou cancelar' })
  mudarStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: StatusContratoDto,
  ) {
    return this.service.mudarStatus(id, dto.status);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remover(@Param('id', ParseIntPipe) id: number) {
    return this.service.remover(id);
  }

  @Post(':id/parcelas')
  @ApiOperation({ summary: 'Gerar as parcelas que faltam' })
  gerarParcelas(@Param('id', ParseIntPipe) id: number) {
    return this.service.gerarParcelas(id);
  }

  @Post(':id/boletos')
  @ApiOperation({
    summary: 'Gerar boletos das parcelas em aberto (exige o Financeiro)',
  })
  gerarBoletos(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.gerarBoletos(id, user);
  }

  @Post(':id/documento')
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Anexar o documento do contrato' })
  @UseInterceptors(
    FileInterceptor('arquivo', documentUploadOptions(PASTA_CONTRATOS)),
  )
  anexarDocumento(
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (!file) throw new BadRequestException('Selecione um arquivo.');
    return this.service.anexarDocumento(id, file);
  }

  @Get(':id/documento')
  @ApiOperation({ summary: 'Abrir o documento do contrato' })
  async documento(@Param('id', ParseIntPipe) id: number, @Res() res: Response) {
    const { path, mime, nome } = await this.service.documento(id);
    sendUploadedFile(res, path, { nome, mime, inline: true });
  }

  @Delete(':id/documento')
  @HttpCode(HttpStatus.NO_CONTENT)
  removerDocumento(@Param('id', ParseIntPipe) id: number) {
    return this.service.removerDocumento(id);
  }
}
