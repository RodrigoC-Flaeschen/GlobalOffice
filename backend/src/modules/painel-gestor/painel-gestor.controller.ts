/*
 * Painel do gestor (Administrativo > Controladoria; tela painel-gestor).
 * Os blocos de Jurídico e Financeiro só vêm se o cliente tiver esses módulos.
 */
import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequireModule } from '../auth/decorators/require-module.decorator';
import { RequirePermission } from '../auth/decorators/require-permission.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { PainelGestorService } from './painel-gestor.service';

@ApiTags('Painel do gestor')
@ApiBearerAuth()
@RequireModule('administrativo')
@Controller({ path: 'painel-gestor', version: '1' })
export class PainelGestorController {
  constructor(private readonly service: PainelGestorService) {}

  @Get()
  @RequirePermission('painel-gestor', 'view')
  @ApiOperation({ summary: 'O dia, os alertas e os indicadores do escritório' })
  painel(@CurrentUser() user: JwtPayload) {
    return this.service.painel(user);
  }
}
