import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';
import { NoModuleRequired } from './modules/auth/decorators/require-module.decorator';

@NoModuleRequired()
@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }
}
