/*
 * IA no dia a dia do Jurídico: análise de publicação, prazos sugeridos e situação do
 * processo. Exige o módulo Jurídico e o recurso anamnese_ia.
 * Controller explícito (sem herança) para o teste module-coverage enxergar as rotas.
 */
import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  RequireFeature,
  RequireModule,
} from 'src/modules/auth/decorators/require-module.decorator';
import { IaJuridicaService } from './ia-juridica.service';
import { AnalisarPublicacaoDto, EscolherIaDto } from './dto/ia-juridica.dto';

@ApiTags('Jurídico - IA')
@ApiBearerAuth()
@RequireModule('juridico')
@RequireFeature('anamnese_ia')
@Controller({ path: 'juridico/ia', version: '1' })
export class IaJuridicaController {
  constructor(private readonly service: IaJuridicaService) {}

  @Post('publicacoes/:id/consultar')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Análise da publicação pela IA escolhida' })
  analisarPublicacao(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AnalisarPublicacaoDto,
  ) {
    return this.service.analisarPublicacao(id, dto.provedor, dto.pergunta);
  }

  @Post('publicacoes/:id/prazos/consultar')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Prazos que a publicação abre, sugeridos pela IA' })
  sugerirPrazos(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: EscolherIaDto,
  ) {
    return this.service.sugerirPrazos(id, dto.provedor);
  }

  @Post('processos/:id/consultar')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Situação do processo resumida pela IA' })
  situacaoProcesso(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: EscolherIaDto,
  ) {
    return this.service.situacaoProcesso(id, dto.provedor);
  }
}
