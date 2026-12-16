import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { PaginationDto } from 'src/common/dto/pagination.dto';
import {
  data,
  idRef,
  opcional,
  texto,
  valor,
  vazioParaNull,
} from '../../dto-comum';
import { COMPETENCIA } from '../regras';

const uf = () => (alvo: object, chave: string) => {
  ApiPropertyOptional({ example: 'DF' })(alvo, chave);
  vazioParaNull()(alvo, chave);
  opcional()(alvo, chave);
  Matches(/^[A-Za-z]{2}$/, { message: 'UF inválida.' })(alvo, chave);
};

export class DevedorDto {
  @ApiProperty({ description: 'Pessoa do cadastro que deve' })
  @Type(() => Number)
  @IsInt({ message: 'Escolha o devedor.' })
  @Min(1, { message: 'Escolha o devedor.' })
  pessoaId: number;

  /** Cliente do escritório a quem a dívida é devida. */
  @idRef() credorId?: number | null;
  @texto(30) matricula?: string | null;
  @uf() uf?: string | null;
  @idRef() grupoId?: number | null;
  @texto(5000) observacoes?: string | null;
}

export class UpdateDevedorDto extends PartialType(DevedorDto) {}

export class DividaDto {
  @ApiPropertyOptional({ example: '2025-03' })
  @vazioParaNull()
  @opcional()
  @Matches(COMPETENCIA, { message: 'Competência inválida (mês/ano).' })
  competencia?: string | null;

  @ApiProperty({ example: '2025-04-10' })
  @IsDateString({ strict: true }, { message: 'Informe o vencimento.' })
  vencimento: string;

  @ApiProperty({ example: 350.5 })
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'Informe o valor original.' })
  @Min(0.01, { message: 'O valor precisa ser maior que zero.' })
  @Max(9_999_999_999_999)
  valor: number;

  @texto(200) observacao?: string | null;
}

/** Registrar o ajuizamento: liga um processo já cadastrado ou cria um novo. */
export class AjuizamentoDto {
  @idRef() processoId?: number | null;

  // Processo novo (sem processoId). O cliente é o credor e a parte contrária, o devedor.
  @texto(50) numero?: string | null;
  @idRef() foroId?: number | null;
  @idRef() acaoId?: number | null;
  @uf() uf?: string | null;
  @idRef() grupoId?: number | null;
  @valor() valorCausa?: number | null;
  @data() dataAjuizamento?: string | null;
  @texto(20000) objeto?: string | null;
  @idRef() advogadoId?: number | null;
}

export const ORDENS_DEVEDORES = [
  'nome',
  'cpf',
  'matricula',
  'divida',
  'ajuizamento',
  'id',
] as const;

export class ListarDevedoresDto extends PaginationDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  busca?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  credorId?: number;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(20)
  cpf?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(30)
  matricula?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @Matches(/^[A-Za-z]{2}$/)
  uf?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  grupoId?: number;
  @ApiPropertyOptional({ description: 'Com parcela vencendo até' })
  @IsOptional()
  @IsDateString({ strict: true })
  vencimentoAte?: string;
  @ApiPropertyOptional({ description: 'Dívida original até' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  valorAte?: number;
  @ApiPropertyOptional({ enum: ['todos', 'nao', 'sim'] })
  @IsOptional()
  @IsIn(['todos', 'nao', 'sim'])
  ajuizamento?: 'todos' | 'nao' | 'sim';
  @ApiPropertyOptional({ enum: ORDENS_DEVEDORES })
  @IsOptional()
  @IsIn(ORDENS_DEVEDORES)
  ordem?: (typeof ORDENS_DEVEDORES)[number];
  @ApiPropertyOptional({ enum: ['asc', 'desc'] })
  @IsOptional()
  @IsIn(['asc', 'desc'])
  direcao?: 'asc' | 'desc';
}
