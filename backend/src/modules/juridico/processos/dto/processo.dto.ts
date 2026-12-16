import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { PaginationDto } from 'src/common/dto/pagination.dto';
import { CLASSIFICACOES_ADVOGADO } from '../processo-advogado.entity';
import type { ClassificacaoAdvogado } from '../processo-advogado.entity';

/** Texto vazio vira null (campo apagado na tela). */
const vazioParaNull = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && value.trim() === '' ? null : value,
  );
const opcional = () => ValidateIf((_o, v) => v !== null && v !== undefined);
const texto = (max: number) => (alvo: object, chave: string) => {
  ApiPropertyOptional()(alvo, chave);
  vazioParaNull()(alvo, chave);
  opcional()(alvo, chave);
  IsString()(alvo, chave);
  MaxLength(max)(alvo, chave);
};
const data = () => (alvo: object, chave: string) => {
  ApiPropertyOptional({ example: '2026-12-16' })(alvo, chave);
  vazioParaNull()(alvo, chave);
  opcional()(alvo, chave);
  IsDateString({ strict: true }, { message: 'Data inválida.' })(alvo, chave);
};
const idRef = () => (alvo: object, chave: string) => {
  ApiPropertyOptional()(alvo, chave);
  opcional()(alvo, chave);
  IsInt()(alvo, chave);
  Min(1)(alvo, chave);
};
const valor = () => (alvo: object, chave: string) => {
  ApiPropertyOptional({ example: 1500.5 })(alvo, chave);
  opcional()(alvo, chave);
  IsNumber({ maxDecimalPlaces: 2 }, { message: 'Valor inválido.' })(
    alvo,
    chave,
  );
  Min(0)(alvo, chave);
  Max(9_999_999_999_999)(alvo, chave);
};

export class ProcessoDto {
  @ApiPropertyOptional({
    description: 'Sem pasta e com pastaAutomatica, o sistema numera',
  })
  @vazioParaNull()
  @opcional()
  @IsString()
  @MaxLength(30)
  pasta?: string | null;

  @ApiPropertyOptional({
    description: 'Gera a pasta pela regra padrão da Pasta Automática',
  })
  @IsOptional()
  @IsBoolean()
  pastaAutomatica?: boolean;

  @texto(50) numero?: string | null;

  @ApiPropertyOptional({ enum: ['judicial', 'administrativa'] })
  @IsOptional()
  @IsIn(['judicial', 'administrativa'])
  tipo?: 'judicial' | 'administrativa';

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  capturaRobo?: boolean;

  @idRef() grupoId?: number | null;
  @idRef() foroId?: number | null;
  @idRef() acaoId?: number | null;
  @texto(100) cidadeOrigem?: string | null;

  @ApiPropertyOptional({ example: 'SP' })
  @vazioParaNull()
  @opcional()
  @Matches(/^[A-Z]{2}$/, { message: 'UF inválida.' })
  uf?: string | null;

  @idRef() advogadoContrarioId?: number | null;
  @idRef() relatorId?: number | null;
  @idRef() materiaId?: number | null;

  @ApiPropertyOptional()
  @vazioParaNull()
  @opcional()
  @IsUUID()
  gestorId?: string | null;

  @idRef() execucaoId?: number | null;
  @idRef() situacaoId?: number | null;
  @idRef() classificacaoId?: number | null;
  @idRef() areaId?: number | null;

  @texto(20000) objeto?: string | null;
  @texto(20000) observacoes?: string | null;

  @data() dataProtocolo?: string | null;
  @data() dataAjuizamento?: string | null;
  @data() dataDistribuicao?: string | null;
  @data() dataContestacao?: string | null;
  @data() dataTransitoJulgado?: string | null;
  @data() dataEncerramento?: string | null;

  @ApiPropertyOptional({ enum: ['individual', 'coletivo'] })
  @vazioParaNull()
  @opcional()
  @IsIn(['individual', 'coletivo'])
  opcao?: 'individual' | 'coletivo' | null;

  @ApiPropertyOptional({ enum: ['originario', 'recurso'] })
  @vazioParaNull()
  @opcional()
  @IsIn(['originario', 'recurso'])
  nivel?: 'originario' | 'recurso' | null;

  // Aba "Valores do processo"
  @valor() valorCausa?: number | null;
  @data() dataValorCausa?: string | null;
  @valor() valorLiquidacao?: number | null;
  @data() dataValorLiquidacao?: string | null;
  @valor() valorArbitrado?: number | null;
  @data() dataValorArbitrado?: string | null;
  @valor() sucumbencia?: number | null;
  @texto(50) numeroAlvara?: string | null;
  @data() dataAlvara?: string | null;
  @valor() honorariosPericiais?: number | null;
  @valor() honorariosAdvocaticios?: number | null;
}

export class UpdateProcessoDto extends PartialType(ProcessoDto) {}

export const SITUACOES_LISTA = [
  'ativos',
  'encerrados',
  'excluidos',
  'todos',
] as const;
export const ORDENS_PROCESSO = [
  'pasta',
  'numero',
  'cliente',
  'adverso',
  'foro',
  'id',
] as const;

export class ListarProcessosDto extends PaginationDto {
  @ApiPropertyOptional({
    description: 'Pasta, número, cliente ou parte contrária',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  busca?: string;

  @ApiPropertyOptional({ enum: SITUACOES_LISTA, default: 'ativos' })
  @IsOptional()
  @IsIn(SITUACOES_LISTA)
  situacao?: (typeof SITUACOES_LISTA)[number];

  @ApiPropertyOptional({ enum: ['interno', 'api'] })
  @IsOptional()
  @IsIn(['interno', 'api'])
  origem?: 'interno' | 'api';

  @ApiPropertyOptional({ enum: ['judicial', 'administrativa'] })
  @IsOptional()
  @IsIn(['judicial', 'administrativa'])
  tipo?: 'judicial' | 'administrativa';

  @ApiPropertyOptional({ enum: ['marcados', 'desmarcados'] })
  @IsOptional()
  @IsIn(['marcados', 'desmarcados'])
  captura?: 'marcados' | 'desmarcados';

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  grupoId?: number;
  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  foroId?: number;
  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  acaoId?: number;
  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  materiaId?: number;
  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  situacaoId?: number;
  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  classificacaoId?: number;
  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  areaId?: number;
  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  execucaoId?: number;
  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  advogadoId?: number;
  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  clienteId?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Matches(/^[A-Z]{2}$/)
  uf?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  cidadeOrigem?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  objeto?: string;

  @ApiPropertyOptional({ enum: ORDENS_PROCESSO })
  @IsOptional()
  @IsIn(ORDENS_PROCESSO)
  ordem?: (typeof ORDENS_PROCESSO)[number];
  @ApiPropertyOptional({ enum: ['asc', 'desc'] })
  @IsOptional()
  @IsIn(['asc', 'desc'])
  direcao?: 'asc' | 'desc';
}

export class ParteDto {
  @ApiProperty({ enum: ['cliente', 'contraria'] })
  @IsIn(['cliente', 'contraria'], { message: 'Polo inválido.' })
  polo: 'cliente' | 'contraria';

  @ApiProperty()
  @IsInt({ message: 'Escolha a pessoa.' })
  @Min(1)
  pessoaId: number;

  @idRef() qualificacaoId?: number | null;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() efetivado?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() principal?: boolean;
  @valor() valorCausa?: number | null;
  @data() dataValorCausa?: string | null;
  @valor() valorEconomico?: number | null;
  @data() dataValorEconomico?: string | null;
  @data() dataEntregaDocumentacao?: string | null;
  @texto(2000) observacoes?: string | null;
}

export class UpdateParteDto extends PartialType(ParteDto) {}

export class AdvogadoProcessoDto {
  @ApiProperty()
  @IsInt({ message: 'Escolha o advogado.' })
  @Min(1)
  advogadoId: number;

  @ApiPropertyOptional({ enum: CLASSIFICACOES_ADVOGADO })
  @IsOptional()
  @IsIn(CLASSIFICACOES_ADVOGADO, { message: 'Classificação inválida.' })
  classificacao?: ClassificacaoAdvogado;
}

export class CampoConfigDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  campo: string;

  @ApiPropertyOptional()
  @vazioParaNull()
  @opcional()
  @IsString()
  @MaxLength(40)
  rotulo?: string | null;

  @ApiProperty()
  @IsBoolean()
  visivel: boolean;
}

export class SalvarConfigCamposDto {
  @ApiProperty({ type: [CampoConfigDto] })
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => CampoConfigDto)
  campos: CampoConfigDto[];
}
