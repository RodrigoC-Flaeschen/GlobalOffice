import {
  ApiProperty,
  ApiPropertyOptional,
  IntersectionType,
  PartialType,
} from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEmail,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { PaginationDto } from 'src/common/dto/pagination.dto';
import { data, idRef, opcional, texto, vazioParaNull } from '../../dto-comum';
import { STATUS_PUBLICACAO, TIPOS_LISTA } from '../diarios.entity';
import type { StatusPublicacao, TipoLista } from '../diarios.entity';

const textoObrigatorio =
  (max: number, msg: string) => (alvo: object, chave: string) => {
    ApiProperty()(alvo, chave);
    IsString()(alvo, chave);
    vazioParaNull()(alvo, chave);
    IsNotEmpty({ message: msg })(alvo, chave);
    MaxLength(max)(alvo, chave);
  };

// ─── Publicações ──────────────────────────────────────────────────────────────

/** Publicação incluída à mão (ou recebida da integração com os robôs). */
export class PublicacaoDto {
  @ApiProperty({ example: '2026-12-16' })
  @IsDateString({ strict: true }, { message: 'Informe a data da publicação.' })
  dataPublicacao: string;

  @textoObrigatorio(100_000, 'Informe o conteúdo da publicação.')
  conteudo: string;

  @data() dataDivulgacao?: string | null;
  @texto(200) diario?: string | null;
  @texto(50) edicao?: string | null;
  @texto(20) paginaInicial?: string | null;
  @texto(20) paginaFinal?: string | null;
  @texto(40) numeroProcesso?: string | null;
  @texto(200) cidade?: string | null;

  @ApiPropertyOptional()
  @vazioParaNull()
  @opcional()
  @Matches(/^[A-Z]{2}$/, { message: 'UF inválida.' })
  uf?: string | null;

  @texto(200) orgao?: string | null;
  @texto(200) vara?: string | null;
  @texto(5000) cabecalho?: string | null;
  @texto(500) advogado?: string | null;
  @texto(30) oab?: string | null;
  @idRef() advogadoId?: number | null;
  @idRef() processoId?: number | null;
  @texto(200) codigo?: string | null;
  @texto(1000) palavraChave?: string | null;
}

export const FILAS = [
  'recentes',
  'analisadas',
  'conferidas',
  'baixadas',
  'com-prazo',
  'todas',
] as const;
export type Fila = (typeof FILAS)[number];

export const ORDENS_PUBLICACAO = [
  'dataPublicacao',
  'diario',
  'orgao',
  'vara',
  'advogado',
  'processo',
  'id',
] as const;

const filtroTexto = () => (alvo: object, chave: string) => {
  ApiPropertyOptional()(alvo, chave);
  IsOptional()(alvo, chave);
  IsString()(alvo, chave);
  MaxLength(200)(alvo, chave);
};
const filtroData = () => (alvo: object, chave: string) => {
  ApiPropertyOptional()(alvo, chave);
  IsOptional()(alvo, chave);
  IsDateString({ strict: true })(alvo, chave);
};
const filtroId = () => (alvo: object, chave: string) => {
  ApiPropertyOptional()(alvo, chave);
  IsOptional()(alvo, chave);
  Type(() => Number)(alvo, chave);
  IsInt()(alvo, chave);
  Min(1)(alvo, chave);
};

/** Filtros do Gestor e da Consulta (sem a fila e a página). */
export class FiltroPublicacoesDto {
  @filtroData() de?: string;
  @filtroData() ate?: string;
  @filtroTexto() orgao?: string;
  @filtroTexto() vara?: string;
  @filtroTexto() advogado?: string;
  @filtroTexto() diario?: string;
  @ApiPropertyOptional({
    description: 'Palavra destacada que precisa aparecer no texto',
  })
  @filtroTexto()
  destaque?: string;
  @filtroTexto() busca?: string;
  @filtroId() processoId?: number;
  @ApiPropertyOptional({ description: 'Cliente (pessoa) do processo' })
  @filtroId()
  clienteId?: number;
}

export class ListarPublicacoesDto extends IntersectionType(
  PaginationDto,
  FiltroPublicacoesDto,
) {
  @ApiPropertyOptional({ enum: FILAS, default: 'todas' })
  @IsOptional()
  @IsIn(FILAS)
  fila?: Fila;

  @ApiPropertyOptional({ enum: ORDENS_PUBLICACAO })
  @IsOptional()
  @IsIn(ORDENS_PUBLICACAO)
  ordem?: (typeof ORDENS_PUBLICACAO)[number];

  @ApiPropertyOptional({ enum: ['asc', 'desc'] })
  @IsOptional()
  @IsIn(['asc', 'desc'])
  direcao?: 'asc' | 'desc';
}

export class StatusDto {
  @ApiProperty({ enum: STATUS_PUBLICACAO })
  @IsIn(STATUS_PUBLICACAO, { message: 'Etapa inválida.' })
  status: StatusPublicacao;
}

export class StatusEmBlocoDto extends StatusDto {
  @ApiProperty({ type: [Number] })
  @IsArray()
  @ArrayMinSize(1, { message: 'Marque pelo menos uma publicação.' })
  @ArrayMaxSize(500)
  @IsInt({ each: true })
  @Min(1, { each: true })
  ids: number[];
}

export class LidaDto {
  @ApiProperty() @IsBoolean() lida: boolean;
}

export class VincularProcessoDto {
  @ApiProperty({ nullable: true })
  @ValidateIf((_o, v) => v !== null)
  @IsInt()
  @Min(1)
  processoId: number | null;
}

export class EncaminharDto {
  @ApiPropertyOptional() @IsOptional() @IsBoolean() advogados?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() gestor?: boolean;
  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsUUID('all', { each: true })
  usuarios?: string[];
  @texto(200) email?: string | null;
  @texto(2000) mensagem?: string | null;
}

// ─── Listas (destaques e exceções) ────────────────────────────────────────────

export class TipoListaParam {
  @ApiProperty({ enum: TIPOS_LISTA })
  @IsIn(TIPOS_LISTA, { message: 'Lista inválida.' })
  tipo: TipoLista;
}

export class ItemListaParam extends TipoListaParam {
  @ApiProperty() @Type(() => Number) @IsInt() @Min(1) id: number;
}

export class ItemListaDto {
  @textoObrigatorio(200, 'Preencha o texto.')
  texto: string;

  @ApiPropertyOptional({
    description: 'Só na exceção de vara: vale só para este advogado',
  })
  @texto(200)
  advogado?: string | null;
}

// ─── Nomes credenciados ───────────────────────────────────────────────────────

const chaves = () => (alvo: object, chave: string) => {
  ApiPropertyOptional({ type: [String] })(alvo, chave);
  IsOptional()(alvo, chave);
  IsArray()(alvo, chave);
  ArrayMaxSize(100)(alvo, chave);
  IsString({ each: true })(alvo, chave);
  MaxLength(200, { each: true })(alvo, chave);
};

export class CredenciadoDto {
  @ApiProperty()
  @IsInt({ message: 'Escolha o advogado.' })
  @Min(1)
  advogadoId: number;

  @ApiPropertyOptional()
  @vazioParaNull()
  @opcional()
  @IsEmail({}, { message: 'E-mail alternativo inválido.' })
  @MaxLength(200)
  emailAlternativo?: string | null;

  @ApiPropertyOptional() @IsOptional() @IsBoolean() titular?: boolean;
  @chaves() chavesEnvio?: string[];
  @chaves() chavesBloqueio?: string[];
}

export class UpdateCredenciadoDto extends PartialType(CredenciadoDto) {}

// ─── Configuração dos robôs ───────────────────────────────────────────────────

export class ConfigDiariosDto {
  @ApiProperty() @IsBoolean() cadastrarProcessos: boolean;
  @ApiProperty() @IsBoolean() capturaDatajud: boolean;
  @ApiProperty() @IsBoolean() capturaDjen: boolean;
  @ApiProperty({ enum: ['advogado', 'parte'] })
  @IsIn(['advogado', 'parte'])
  chaveBuscaDjen: 'advogado' | 'parte';
  @ApiProperty() @IsBoolean() iaPrazos: boolean;
}
