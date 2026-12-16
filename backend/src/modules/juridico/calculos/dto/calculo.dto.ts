import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { data, idRef, opcional, texto } from '../../dto-comum';

const percentual = () => (alvo: object, chave: string) => {
  ApiPropertyOptional({ example: 1, description: 'Percentual (%)' })(
    alvo,
    chave,
  );
  opcional()(alvo, chave);
  IsNumber({ maxDecimalPlaces: 4 }, { message: 'Percentual inválido.' })(
    alvo,
    chave,
  );
  Min(0)(alvo, chave);
  Max(100)(alvo, chave);
};

export class LancamentoDto {
  @ApiProperty({ example: '2026-01-15' })
  @IsDateString({ strict: true }, { message: 'Data do lançamento inválida.' })
  data: string;

  @ApiProperty({ example: 1500 })
  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'Valor do lançamento inválido.' },
  )
  @Min(0.01, { message: 'O valor do lançamento precisa ser maior que zero.' })
  @Max(9_999_999_999_999)
  valor: number;

  @texto(120) titulo?: string | null;

  @ApiProperty({ enum: ['parcela', 'despesa'] })
  @IsIn(['parcela', 'despesa'])
  tipo: 'parcela' | 'despesa';
}

/** Parâmetros do cálculo (os mesmos para processar e para salvar). */
export class ParametrosCalculoDto {
  @ApiProperty({ example: '2026-12-16' })
  @IsDateString({ strict: true }, { message: 'Informe a data da atualização.' })
  dataAtualizacao: string;

  @ApiPropertyOptional({
    example: 'INPC',
    description: 'Sem índice: não corrige',
  })
  @opcional()
  @IsString()
  @MaxLength(20)
  indice?: string | null;

  @data() inicioCorrecao?: string | null;
  @percentual() jurosMes?: number | null;

  @ApiPropertyOptional({ enum: ['parcelas', 'parcelas-despesas'] })
  @IsOptional()
  @IsIn(['parcelas', 'parcelas-despesas'])
  jurosSobre?: 'parcelas' | 'parcelas-despesas';

  @data() inicioJuros?: string | null;
  @percentual() multa?: number | null;

  @ApiPropertyOptional({ enum: ['corrigido', 'corrigido-juros'] })
  @IsOptional()
  @IsIn(['corrigido', 'corrigido-juros'])
  multaSobre?: 'corrigido' | 'corrigido-juros';

  @percentual() honorarios?: number | null;
  @idRef() clienteId?: number | null;
  @idRef() processoId?: number | null;
}
export type ParametrosSalvos = Omit<
  ParametrosCalculoDto,
  'clienteId' | 'processoId'
>;

export class ProcessarCalculoDto extends ParametrosCalculoDto {
  @ApiProperty({ type: [LancamentoDto] })
  @IsArray()
  @ArrayMinSize(1, { message: 'Inclua ao menos uma parcela ou despesa.' })
  @ArrayMaxSize(600)
  @ValidateNested({ each: true })
  @Type(() => LancamentoDto)
  lancamentos: LancamentoDto[];
}

export class SalvarCalculoDto extends ProcessarCalculoDto {
  @ApiProperty({ example: 'Cobrança - cliente X' })
  @IsString({ message: 'Informe a referência do cálculo.' })
  @IsNotEmpty({ message: 'Informe a referência do cálculo.' })
  @MaxLength(120)
  referencia: string;
}
