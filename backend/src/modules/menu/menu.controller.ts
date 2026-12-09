import { Controller, Get } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { MenuService } from './menu.service';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { NoModuleRequired } from '../auth/decorators/require-module.decorator';

@ApiTags('Menu')
@ApiBearerAuth()
@NoModuleRequired()
@Controller({ path: 'me', version: '1' })
export class MenuController {
  constructor(private readonly service: MenuService) {}

  @Get('menu')
  @ApiOperation({ summary: 'Retorna menu dinâmico do usuário logado' })
  getMenu(@CurrentUser() user: JwtPayload) {
    return this.service.getMenu(user);
  }
}
