import { Controller, Get, Put, Post, Body, Param } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { IsString, IsOptional } from 'class-validator';
import { IaConfigService, IaConfigDto } from './ia-config.service';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { RequireModule } from '../auth/decorators/require-module.decorator';

class TestDto {
  @IsString()
  @IsOptional()
  mensagem?: string;
}

@ApiTags('IA Config')
@ApiBearerAuth()
@RequireModule('ia')
@Controller({ path: 'ia', version: '1' })
export class IaConfigController {
  constructor(private readonly service: IaConfigService) {}

  @Get(':provider')
  @ApiOperation({ summary: 'Obter configuração de IA por provider' })
  findOne(@CurrentUser() user: JwtPayload, @Param('provider') provider: string) {
    return this.service.findOne(user, provider);
  }

  @Put(':provider')
  @ApiOperation({ summary: 'Salvar configuração de IA por provider' })
  save(
    @CurrentUser() user: JwtPayload,
    @Param('provider') provider: string,
    @Body() dto: IaConfigDto,
  ) {
    return this.service.save(user, provider, dto);
  }

  @Post(':provider/test')
  @ApiOperation({ summary: 'Testar integração de IA por provider' })
  test(
    @CurrentUser() user: JwtPayload,
    @Param('provider') provider: string,
    @Body() dto: TestDto,
  ) {
    return this.service.test(user, provider, dto.mensagem ?? '');
  }
}
