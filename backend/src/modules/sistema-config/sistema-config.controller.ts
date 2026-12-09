import { Controller, Get, Put, Body, Param } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { SistemaConfigService } from './sistema-config.service';
import { RequireMaster } from '../auth/decorators/require-master.decorator';

@ApiTags('Sistema Config')
@ApiBearerAuth()
// Antes usava @UseGuards(RequireMasterGuard) sem o metadado @RequireMaster(), e o guard
// liberava qualquer usuário. Agora a rota é realmente restrita à Qualidata.
@RequireMaster()
@Controller({ path: 'sistema-config', version: '1' })
export class SistemaConfigController {
  constructor(private readonly service: SistemaConfigService) {}

  @Get(':chave')
  async get(@Param('chave') chave: string) {
    const valor = await this.service.get(chave);
    return { success: true, data: valor };
  }

  @Put(':chave')
  async set(@Param('chave') chave: string, @Body() body: Record<string, unknown>) {
    await this.service.set(chave, body);
    return { success: true };
  }
}
