import { memoryUploadOptions, SPREADSHEET_EXTENSIONS, MAX_SPREADSHEET_BYTES } from 'src/common/upload';
import {
  BadRequestException,
  Body,
  Controller,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { lerPlanilhaInadimplencia, lerPlanilhaUnidades } from './planilha-isolada';
import { UnidadeImportada } from './importacao-unidades.util';
import { GestaoCobrancaService } from './gestao-cobranca.service';
import { RequireModule, RequireFeature } from '../auth/decorators/require-module.decorator';
import { RequirePermission } from 'src/modules/auth/decorators/require-permission.decorator';

@ApiTags('Gestão de Cobrança')
@ApiBearerAuth()
@RequireModule('financeiro')
@RequireFeature('gestao-cobranca')
@Controller({ path: 'gestao-cobranca/importacao', version: '1' })
export class ImportacaoExcelController {
  constructor(private readonly service: GestaoCobrancaService) {}

  @Post('preview')
  @ApiConsumes('multipart/form-data')
  @ApiOperation({
    summary:
      'Ler uma planilha de inadimplência e devolver os dados encontrados (Unidade, Proprietário, Vencimento, Valor)',
  })
  @UseInterceptors(FileInterceptor('arquivo', memoryUploadOptions({ allowed: SPREADSHEET_EXTENSIONS, maxBytes: MAX_SPREADSHEET_BYTES })))
  preview(@UploadedFile() file: Express.Multer.File) {
    if (!file) throw new BadRequestException('Selecione o arquivo Excel');
    return lerPlanilhaInadimplencia(file.buffer);
  }

  @RequirePermission('cobranca-importacao', 'create')
  @Post('importar')
  @ApiOperation({
    summary:
      'Importar os lançamentos lidos da planilha: cria as unidades de cobrança que faltarem e lança os débitos nos Registros de Cobrança',
  })
  importar(
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.importarInadimplencia(body);
  }

  @Post('sugestoes-unidade')
  @ApiOperation({
    summary:
      'Para cada nome de proprietário sem unidade identificada na planilha, verificar se já existe uma unidade cadastrada vinculada a esse nome',
  })
  sugestoesUnidade(
    @Body() body: { clienteId?: number; nomes?: string[] },
  ) {
    if (!body.clienteId) {
      throw new BadRequestException('Informe o cliente para buscar sugestões.');
    }
    return this.service.buscarUnidadesPorNome(
      body.clienteId,
      body.nomes ?? [],
    );
  }

  @Post('unidades/preview')
  @ApiConsumes('multipart/form-data')
  @ApiOperation({
    summary:
      'Ler uma planilha de unidades (imóvel + pessoa que ocupa) e devolver os dados encontrados',
  })
  @UseInterceptors(FileInterceptor('arquivo', memoryUploadOptions({ allowed: SPREADSHEET_EXTENSIONS, maxBytes: MAX_SPREADSHEET_BYTES })))
  previewUnidades(@UploadedFile() file: Express.Multer.File) {
    if (!file) throw new BadRequestException('Selecione o arquivo Excel');
    return lerPlanilhaUnidades(file.buffer);
  }

  @RequirePermission('cobranca-importacao', 'create')
  @Post('unidades/importar')
  @ApiOperation({
    summary:
      'Importar as unidades lidas da planilha para o Cadastro de Unidades, vinculadas ao cliente selecionado',
  })
  importarUnidades(
    @Body()
    body: {
      clienteId?: number;
      clienteNome?: string;
      unidades?: UnidadeImportada[];
    },
  ) {
    return this.service.importarUnidades(body);
  }
}
