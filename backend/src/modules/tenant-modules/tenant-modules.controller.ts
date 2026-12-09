import { Controller, Get, Put, Param, Body } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { TenantModulesService } from './tenant-modules.service';
import { UpdateTenantModulesDto } from './dto/update-tenant-modules.dto';
import { UpdateTenantFeaturesDto } from './dto/update-tenant-features.dto';
import { RequireMaster } from '../auth/decorators/require-master.decorator';

@ApiTags('Tenant Modules')
@ApiBearerAuth()
@RequireMaster()
@Controller({ path: 'tenants', version: '1' })
export class TenantModulesController {
  constructor(private readonly service: TenantModulesService) {}

  @Get(':id/modules')
  @ApiOperation({ summary: 'Lista módulos do cliente (master only)' })
  getModules(@Param('id') id: string) {
    return this.service.getModules(id);
  }

  @Put(':id/modules')
  @ApiOperation({ summary: 'Atualiza módulos ativos do cliente (master only)' })
  updateModules(@Param('id') id: string, @Body() dto: UpdateTenantModulesDto) {
    return this.service.updateModules(id, dto);
  }

  @Get(':id/features')
  @ApiOperation({ summary: 'Lista funcionalidades do cliente (master only)' })
  getFeatures(@Param('id') id: string) {
    return this.service.getFeatures(id);
  }

  @Put(':id/features')
  @ApiOperation({ summary: 'Atualiza funcionalidades do cliente (master only)' })
  updateFeatures(@Param('id') id: string, @Body() dto: UpdateTenantFeaturesDto) {
    return this.service.updateFeatures(id, dto);
  }
}
