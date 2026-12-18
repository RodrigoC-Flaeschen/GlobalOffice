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
import { NoModuleRequired } from '../auth/decorators/require-module.decorator';
import { RequirePermission } from 'src/modules/auth/decorators/require-permission.decorator';
import { SociosService } from './socios.service';
import { SocioDto } from './dto/socio.dto';

@ApiTags('Empresas')
@ApiBearerAuth()
@NoModuleRequired()
@Controller({ path: 'empresas/:empresaId/socios', version: '1' })
export class SociosController {
  constructor(private readonly service: SociosService) {}

  @RequirePermission('empresas', 'view')
  @Get()
  @ApiOperation({ summary: 'Quadro societário da empresa' })
  listar(@Param('empresaId', ParseIntPipe) empresaId: number) {
    return this.service.listar(empresaId);
  }

  @RequirePermission('empresas', 'edit')
  @Post()
  @ApiOperation({ summary: 'Incluir sócio' })
  criar(
    @Param('empresaId', ParseIntPipe) empresaId: number,
    @Body() dto: SocioDto,
  ) {
    return this.service.criar(empresaId, dto);
  }

  @RequirePermission('empresas', 'edit')
  @Put(':id')
  @ApiOperation({ summary: 'Alterar sócio' })
  alterar(
    @Param('empresaId', ParseIntPipe) empresaId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SocioDto,
  ) {
    return this.service.alterar(empresaId, id, dto);
  }

  @RequirePermission('empresas', 'edit')
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover sócio' })
  remover(
    @Param('empresaId', ParseIntPipe) empresaId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.service.remover(empresaId, id);
  }
}
