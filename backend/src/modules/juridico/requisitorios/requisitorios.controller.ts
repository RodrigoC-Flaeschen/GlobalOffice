/*
 * RPV / precatórios (Jurídico). Controller explícito (sem herança) para o teste
 * module-coverage enxergar as rotas.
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
import {
  PASTA_REQUISITORIOS,
  RequisitoriosService,
} from './requisitorios.service';
import {
  BaixaDto,
  BaixaEmLoteDto,
  ListarRequisitoriosDto,
  RequisitorioDto,
  TotaisRequisitoriosDto,
  UpdateRequisitorioDto,
} from './dto/requisitorio.dto';
import { RequirePermission } from 'src/modules/auth/decorators/require-permission.decorator';

@ApiTags('Jurídico - RPV / Precatórios')
@ApiBearerAuth()
@RequireModule('juridico')
@Controller({ path: 'juridico/requisitorios', version: '1' })
export class RequisitoriosController {
  constructor(private readonly service: RequisitoriosService) {}

  @Get()
  listar(@Query() q: ListarRequisitoriosDto) {
    return this.service.listar(q);
  }

  @Get('totais')
  @ApiOperation({ summary: 'Contadores do topo (em aberto, disponíveis...)' })
  totais(@Query() q: TotaisRequisitoriosDto) {
    return this.service.totais(q);
  }

  @RequirePermission('rpv-precatorios', 'edit')
  @Post('baixa-em-lote')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Baixar os requisitórios marcados' })
  baixarEmLote(@Body() dto: BaixaEmLoteDto, @CurrentUser() user: JwtPayload) {
    return this.service.baixarEmLote(dto, user);
  }

  @Get(':id')
  buscar(@Param('id', ParseIntPipe) id: number) {
    return this.service.buscar(id);
  }

  @RequirePermission('rpv-precatorios', 'create')
  @Post()
  criar(@Body() dto: RequisitorioDto, @CurrentUser() user: JwtPayload) {
    return this.service.criar(dto, user);
  }

  @RequirePermission('rpv-precatorios', 'edit')
  @Put(':id')
  atualizar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateRequisitorioDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.atualizar(id, dto, user);
  }

  @RequirePermission('rpv-precatorios', 'delete')
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remover(@Param('id', ParseIntPipe) id: number) {
    return this.service.remover(id);
  }

  @RequirePermission('rpv-precatorios', 'edit')
  @Post(':id/baixa')
  @ApiOperation({ summary: 'Dar baixa: valor levantado' })
  baixar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: BaixaDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.baixar(id, dto, user);
  }

  @RequirePermission('rpv-precatorios', 'edit')
  @Delete(':id/baixa')
  @ApiOperation({ summary: 'Desfazer a baixa' })
  desfazerBaixa(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.desfazerBaixa(id, user);
  }

  @RequirePermission('rpv-precatorios', 'edit')
  @Post(':id/email-executor')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Enviar e-mail ao executor' })
  avisarExecutor(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.service.avisarExecutor(id, user);
  }

  @RequirePermission('rpv-precatorios', 'edit')
  @Post(':id/documento')
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Anexar o documento vinculado' })
  @UseInterceptors(
    FileInterceptor('arquivo', documentUploadOptions(PASTA_REQUISITORIOS)),
  )
  anexarDocumento(
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (!file) throw new BadRequestException('Selecione um arquivo.');
    return this.service.anexarDocumento(id, file);
  }

  @Get(':id/documento')
  async documento(@Param('id', ParseIntPipe) id: number, @Res() res: Response) {
    const { path, mime, nome } = await this.service.documento(id);
    sendUploadedFile(res, path, { nome, mime, inline: true });
  }

  @RequirePermission('rpv-precatorios', 'edit')
  @Delete(':id/documento')
  @HttpCode(HttpStatus.NO_CONTENT)
  removerDocumento(@Param('id', ParseIntPipe) id: number) {
    return this.service.removerDocumento(id);
  }
}
