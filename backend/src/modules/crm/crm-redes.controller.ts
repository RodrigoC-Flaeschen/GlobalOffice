/*
 * CRM > Redes sociais (Administrativo, módulo exclusivo 'crm'; tela crm-redes) e a
 * entrada pública do formulário do site (sem login: vale a chave do site).
 */
import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import {
  RequireFeature,
  RequireModule,
} from '../auth/decorators/require-module.decorator';
import { RequirePermission } from '../auth/decorators/require-permission.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Public } from '../auth/decorators/public.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { tenantIdOf } from '../../common/tenant/tenant-scope';
import { CrmRedesService } from './crm-redes.service';
import { EntradaSiteDto, RedesConfigDto } from './dto';

@ApiTags('CRM')
@ApiBearerAuth()
@RequireModule('administrativo')
@RequireFeature('crm')
@Controller({ path: 'crm/redes', version: '1' })
export class CrmRedesController {
  constructor(private readonly service: CrmRedesService) {}

  @Get()
  @RequirePermission('crm-redes', 'view')
  @ApiOperation({
    summary: 'Situação do formulário do site e de quem recebe os leads',
  })
  obter() {
    return this.service.obter();
  }

  @Put()
  @RequirePermission('crm-redes', 'edit')
  @ApiOperation({
    summary: 'Grava o endereço do site e quem recebe os leads que chegam',
  })
  gravar(@Body() dto: RedesConfigDto) {
    return this.service.gravar(dto);
  }

  @Post('chave-site')
  @RequirePermission('crm-redes', 'edit')
  @ApiOperation({
    summary:
      'Gera (ou troca) a chave do formulário do site; ela só aparece agora',
  })
  gerarChave(@CurrentUser() user: JwtPayload) {
    return this.service.gerarChave(tenantIdOf(user));
  }

  @Delete('chave-site')
  @RequirePermission('crm-redes', 'edit')
  @ApiOperation({ summary: 'Desativa a chave do site' })
  desativarChave() {
    return this.service.desativarChave();
  }
}

@ApiTags('CRM')
@UseGuards(ThrottlerGuard)
@Controller({ path: 'crm/entrada', version: '1' })
export class CrmEntradaController {
  constructor(private readonly service: CrmRedesService) {}

  @Public()
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Post('site')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Formulário do site: cria o lead no CRM do cliente dono da chave',
  })
  site(@Body() dto: EntradaSiteDto, @Headers('origin') origin?: string) {
    return this.service.entradaSite(dto, origin);
  }
}
