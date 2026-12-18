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
import { RequireModule } from '../../auth/decorators/require-module.decorator';
import { RequirePermission } from 'src/modules/auth/decorators/require-permission.decorator';
import { PlanosAsaasService } from './planos-asaas.service';
import { PlanoAsaasDto } from './planos-asaas.dto';

@ApiTags('Financeiro')
@ApiBearerAuth()
@RequireModule('financeiro')
@Controller({ path: 'financeiro/config/asaas/planos', version: '1' })
export class PlanosAsaasController {
  constructor(private readonly service: PlanosAsaasService) {}

  @RequirePermission('config-asaas', 'view')
  @Get()
  @ApiOperation({ summary: 'Planos de cobrança ASAAS por módulo e modalidade' })
  listar() {
    return this.service.listar();
  }

  @RequirePermission('config-asaas', 'create')
  @Post()
  @ApiOperation({ summary: 'Cadastrar plano ASAAS' })
  criar(@Body() dto: PlanoAsaasDto) {
    return this.service.criar(dto);
  }

  @RequirePermission('config-asaas', 'edit')
  @Put(':id')
  @ApiOperation({ summary: 'Alterar plano ASAAS' })
  alterar(@Param('id', ParseIntPipe) id: number, @Body() dto: PlanoAsaasDto) {
    return this.service.alterar(id, dto);
  }

  @RequirePermission('config-asaas', 'delete')
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remover plano ASAAS' })
  remover(@Param('id', ParseIntPipe) id: number) {
    return this.service.remover(id);
  }
}
