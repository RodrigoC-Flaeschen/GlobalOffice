import {
  ApiProperty,
  ApiPropertyOptional,
  OmitType,
  PartialType,
} from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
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
  ValidateNested,
} from 'class-validator';
import { PaginationDto } from 'src/common/dto/pagination.dto';
import {
  data,
  horario,
  idRef,
  opcional,
  texto,
  vazioParaNull,
} from '../../dto-comum';
import { CORES_PRAZO } from '../../prazos/prazo.entity';
import type { CorPrazo } from '../../prazos/prazo.entity';

/** Quem avisar por e-mail ao gravar. */
export class AvisoAudienciaDto {
  @ApiPropertyOptional() @IsOptional() @IsBoolean() advogados?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() gestor?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() advogadoDesignado?: boolean;
  @ApiPropertyOptional({ description: 'Cliente principal do processo' })
  @IsOptional()
  @IsBoolean()
  cliente?: boolean;
  @texto(200) email?: string | null;
}

export class TestemunhaDto {
  @ApiProperty()
  @IsString()
  @vazioParaNull()
  @IsNotEmpty({ message: 'Informe o nome da testemunha.' })
  @MaxLength(150)
  nome: string;

  @ApiPropertyOptional()
  @vazioParaNull()
  @opcional()
  @IsEmail({}, { message: 'E-mail da testemunha inválido.' })
  @MaxLength(200)
  email?: string | null;

  @texto(20) telefone?: string | null;
}

const obrigatorio = 'Informe a data da audiência.';

export class AudienciaDto {
  @ApiProperty() @IsInt() @Min(1) processoId: number;

  @ApiProperty({ example: '2026-12-16' })
  @IsDateString({ strict: true }, { message: obrigatorio })
  data: string;

  @ApiProperty({ example: '14:30' })
  @Matches(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, {
    message: 'Informe o horário da audiência.',
  })
  horario: string;

  @data() dataAr?: string | null;
  @horario() horarioAr?: string | null;

  @ApiProperty({ description: 'Tipo de audiência (tabela tipos-audiencia)' })
  @IsInt({ message: 'Informe o tipo de audiência.' })
  @Min(1)
  tipoId: number;

  @idRef() advogadoId?: number | null;

  @ApiPropertyOptional()
  @opcional()
  @IsUUID()
  operadorId?: string | null;

  @idRef() prepostoId?: number | null;

  @ApiPropertyOptional({ enum: CORES_PRAZO })
  @opcional()
  @IsIn(CORES_PRAZO)
  cor?: CorPrazo | null;

  @texto(20000) providencias?: string | null;

  @ApiPropertyOptional({ description: 'Usuário que realizou a audiência' })
  @opcional()
  @IsUUID()
  realizadaPorId?: string | null;

  @texto(20000) relatorio?: string | null;

  @ApiPropertyOptional({
    type: [TestemunhaDto],
    description: 'Lista completa (substitui a anterior)',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => TestemunhaDto)
  testemunhas?: TestemunhaDto[];

  @ApiPropertyOptional({
    description:
      'true: lança (ou acerta) um prazo na data da audiência; false: retira o prazo lançado',
  })
  @IsOptional()
  @IsBoolean()
  lancarPrazo?: boolean;

  @ApiPropertyOptional({ type: AvisoAudienciaDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => AvisoAudienciaDto)
  avisar?: AvisoAudienciaDto;
}

export class UpdateAudienciaDto extends PartialType(
  OmitType(AudienciaDto, ['processoId'] as const),
) {}

export const SITUACOES_AUDIENCIA = [
  'todas',
  'a-realizar',
  'realizadas',
] as const;
export const ORDENS_AUDIENCIA = [
  'data',
  'dataAr',
  'pasta',
  'advogado',
  'tipo',
  'preposto',
  'id',
] as const;

const filtroData = (descricao: string) => (alvo: object, chave: string) => {
  ApiPropertyOptional({ description: descricao })(alvo, chave);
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

export class ListarAudienciasDto extends PaginationDto {
  @filtroId() processoId?: number;
  @filtroData('Data da audiência a partir de') de?: string;
  @filtroData('Data da audiência até') ate?: string;
  @filtroData('Data do AR a partir de') arDe?: string;
  @filtroData('Data do AR até') arAte?: string;
  @filtroId() advogadoId?: number;
  @filtroId() prepostoId?: number;
  @filtroId() tipoId?: number;

  @ApiPropertyOptional() @IsOptional() @IsUUID() realizadaPorId?: string;

  @ApiPropertyOptional({ enum: SITUACOES_AUDIENCIA, default: 'todas' })
  @IsOptional()
  @IsIn(SITUACOES_AUDIENCIA)
  situacao?: (typeof SITUACOES_AUDIENCIA)[number];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  busca?: string;

  @ApiPropertyOptional({ enum: ORDENS_AUDIENCIA })
  @IsOptional()
  @IsIn(ORDENS_AUDIENCIA)
  ordem?: (typeof ORDENS_AUDIENCIA)[number];

  @ApiPropertyOptional({ enum: ['asc', 'desc'] })
  @IsOptional()
  @IsIn(['asc', 'desc'])
  direcao?: 'asc' | 'desc';
}

export class AgendaAudienciasDto {
  @ApiProperty() @IsDateString({ strict: true }) de: string;
  @ApiProperty() @IsDateString({ strict: true }) ate: string;
}
