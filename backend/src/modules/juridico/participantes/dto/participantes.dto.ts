import {
  ApiProperty,
  ApiPropertyOptional,
  IntersectionType,
} from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import { PaginationDto } from 'src/common/dto/pagination.dto';
import { idRef, texto, vazioParaNull } from '../../dto-comum';
import { DESTINOS, ORIGENS_TAREFA, SITUACOES } from '../participantes.entity';
import type { Destino, OrigemTarefa, Situacao } from '../participantes.entity';
import { PESQUISAS } from '../regras';
import type { Pesquisa } from '../regras';

// ─── Pré-participantes ────────────────────────────────────────────────────────

/** Parte encontrada numa publicação (pelos robôs ou à mão). */
export class PreParticipanteDto {
  @ApiProperty()
  @IsString()
  @vazioParaNull()
  @IsNotEmpty({ message: 'Informe o nome.' })
  @MaxLength(300)
  nome: string;

  @texto(20) documento?: string | null;
  @texto(100) tipo?: string | null;
  @idRef() publicacaoId?: number | null;
  @idRef() processoId?: number | null;
}

class FiltroPreParticipantesDto {
  @ApiPropertyOptional({ enum: SITUACOES, default: 'pendente' })
  @IsOptional()
  @IsIn([...SITUACOES, 'todos'])
  situacao?: Situacao | 'todos';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  busca?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  processoId?: number;

  @ApiPropertyOptional({ enum: ['nome', 'tipo', 'processo', 'id'] })
  @IsOptional()
  @IsIn(['nome', 'tipo', 'processo', 'id'])
  ordem?: 'nome' | 'tipo' | 'processo' | 'id';

  @ApiPropertyOptional({ enum: ['asc', 'desc'] })
  @IsOptional()
  @IsIn(['asc', 'desc'])
  direcao?: 'asc' | 'desc';
}

export class ListarPreParticipantesDto extends IntersectionType(
  PaginationDto,
  FiltroPreParticipantesDto,
) {}

/**
 * Cadastra o participante: sem id, cria o cadastro novo (pessoa, advogado ou advogado
 * contrário); com id, só faz o vínculo com o cadastro que já existe. Nos dois casos,
 * se a publicação tem processo, ele entra no processo.
 */
export class ResolverPreParticipanteDto {
  @ApiProperty({ enum: DESTINOS })
  @IsIn(DESTINOS, { message: 'Escolha como cadastrar.' })
  destino: Destino;

  @ApiPropertyOptional({ description: 'Cadastro que já existe' })
  @idRef()
  id?: number | null;
}

// ─── Tarefas vinculadas ───────────────────────────────────────────────────────

export class TarefaVinculadaDto {
  @ApiProperty()
  @IsString()
  @vazioParaNull()
  @IsNotEmpty({ message: 'Informe o texto a procurar.' })
  @MaxLength(1000)
  texto: string;

  @ApiProperty()
  @IsInt({ message: 'Escolha o fluxo de tarefas.' })
  @Min(1)
  fluxoId: number;

  @ApiProperty({ enum: PESQUISAS })
  @IsIn(PESQUISAS, { message: 'Opção de pesquisa inválida.' })
  pesquisa: Pesquisa;

  @ApiPropertyOptional({
    enum: ORIGENS_TAREFA,
    description:
      'Fonte: publicação (Diários) ou andamento (processos). Sem ela, vale a da tela.',
  })
  @IsOptional()
  @IsIn(ORIGENS_TAREFA, { message: 'Fonte inválida.' })
  origem?: OrigemTarefa;
}
