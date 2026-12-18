/*
 * Ajuda on-line (comum a todos os clientes e módulos).
 */
import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { NoModuleRequired } from '../auth/decorators/require-module.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { AjudaService } from './ajuda.service';
import { PerguntaAjudaDto } from './ajuda.dto';

@ApiTags('Ajuda on-line')
@ApiBearerAuth()
@NoModuleRequired()
@Controller({ path: 'ajuda', version: '1' })
export class AjudaController {
  constructor(private readonly service: AjudaService) {}

  @Post('perguntar')
  @HttpCode(HttpStatus.OK)
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Pergunta sobre o uso do sistema, respondida pela IA',
  })
  perguntar(@CurrentUser() user: JwtPayload, @Body() dto: PerguntaAjudaDto) {
    return this.service.perguntar(user.sub, dto);
  }

  @Get('sem-resposta')
  @ApiOperation({
    summary: 'Perguntas que ficaram sem resposta (gerente e Qualidata)',
  })
  semResposta(@CurrentUser() user: JwtPayload) {
    if (!user.isMasterTenant && user.userType !== 'gerente') {
      throw new ForbiddenException(
        'Só o gerente vê as perguntas sem resposta.',
      );
    }
    return this.service.semResposta();
  }
}
