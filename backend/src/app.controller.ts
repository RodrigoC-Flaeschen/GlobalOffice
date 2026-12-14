import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';
import { NoModuleRequired } from './modules/auth/decorators/require-module.decorator';
import { Public } from './modules/auth/decorators/public.decorator';

@NoModuleRequired()
@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  /** Verificação de saúde (usada pelo docker compose e pelo CI). Não acessa o banco. */
  @Public()
  @Get('health')
  health() {
    return { status: 'ok' };
  }

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }
}
