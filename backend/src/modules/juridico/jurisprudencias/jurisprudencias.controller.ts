/*
 * Jurisprudências (Jurídico): registro e pesquisa. Controller explícito (sem herança)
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
  JurisprudenciasService,
  PASTA_JURISPRUDENCIAS,
} from './jurisprudencias.service';
import {
  JurisprudenciaDto,
  ListarJurisprudenciasDto,
  UpdateJurisprudenciaDto,
} from './dto/jurisprudencia.dto';
import { RequirePermission } from 'src/modules/auth/decorators/require-permission.decorator';

@ApiTags('Jurídico - Jurisprudências')
@ApiBearerAuth()
@RequireModule('juridico')
@Controller({ path: 'juridico/jurisprudencias', version: '1' })
export class JurisprudenciasController {
  constructor(private readonly service: JurisprudenciasService) {}

  @Get()
  @ApiOperation({ summary: 'Pesquisar jurisprudências' })
  listar(@Query() filtro: ListarJurisprudenciasDto) {
    return this.service.listar(filtro);
  }

  @Get(':id')
  buscar(@Param('id', ParseIntPipe) id: number) {
    return this.service.buscar(id);
  }

  @RequirePermission('jurisprudencias-registro', 'create')
  @Post()
  criar(@Body() dto: JurisprudenciaDto, @CurrentUser() user: JwtPayload) {
    return this.service.criar(dto, user);
  }

  @RequirePermission('jurisprudencias-registro', 'edit')
  @Put(':id')
  atualizar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateJurisprudenciaDto,
  ) {
    return this.service.atualizar(id, dto);
  }

  @RequirePermission('jurisprudencias-registro', 'delete')
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remover(@Param('id', ParseIntPipe) id: number) {
    return this.service.remover(id);
  }

  @RequirePermission('jurisprudencias-registro', 'edit')
  @Post(':id/acordao')
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Anexar o arquivo do acórdão' })
  @UseInterceptors(
    FileInterceptor('arquivo', documentUploadOptions(PASTA_JURISPRUDENCIAS)),
  )
  anexarAcordao(
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (!file) throw new BadRequestException('Selecione um arquivo.');
    return this.service.anexarAcordao(id, file);
  }

  @Get(':id/acordao')
  async acordao(@Param('id', ParseIntPipe) id: number, @Res() res: Response) {
    const { path, mime, nome } = await this.service.acordao(id);
    sendUploadedFile(res, path, { nome, mime, inline: true });
  }

  @RequirePermission('jurisprudencias-registro', 'edit')
  @Delete(':id/acordao')
  @HttpCode(HttpStatus.NO_CONTENT)
  removerAcordao(@Param('id', ParseIntPipe) id: number) {
    return this.service.removerAcordao(id);
  }
}
