import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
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
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { TIPOS_CONTATO } from './crm-regras';

/** Texto opcional: espaços nas pontas saem, e vazio vira null. */
const textoOuNulo = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() || null : value,
  );

export class LeadDto {
  @IsString()
  @IsNotEmpty({ message: 'Informe o nome.' })
  @MaxLength(200)
  nome: string;

  @IsIn(['pf', 'pj'])
  tipo: 'pf' | 'pj';

  @IsOptional()
  @textoOuNulo()
  @IsString()
  @MaxLength(20)
  cpfCnpj?: string | null;

  @IsOptional()
  @textoOuNulo()
  @IsString()
  @MaxLength(20)
  celular?: string | null;

  @IsOptional()
  @textoOuNulo()
  @IsString()
  @MaxLength(200)
  email?: string | null;

  @IsOptional()
  @textoOuNulo()
  @IsString()
  @MaxLength(60)
  origem?: string | null;

  @IsOptional()
  @textoOuNulo()
  @IsString()
  @MaxLength(200)
  indicadoPor?: string | null;

  @IsOptional()
  @textoOuNulo()
  @IsString()
  @MaxLength(100)
  areaInteresse?: string | null;

  @IsOptional()
  @textoOuNulo()
  @IsString()
  @MaxLength(5000)
  necessidade?: string | null;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'Valor estimado inválido.' })
  @Min(0)
  valorEstimado?: number | null;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsUUID()
  responsavelId?: string | null;

  @IsOptional()
  @IsInt()
  estagioId?: number;

  @IsOptional()
  @ValidateIf((_, v) => v !== null && v !== '')
  @IsDateString({}, { message: 'Data do próximo contato inválida.' })
  proximoContato?: string | null;

  @IsOptional()
  @textoOuNulo()
  @IsString()
  @MaxLength(200)
  proximaAcao?: string | null;
}

export class FiltroLeadsDto {
  @IsOptional()
  @IsIn(['andamento', 'contratados', 'perdidos', 'todos'])
  situacao?: 'andamento' | 'contratados' | 'perdidos' | 'todos';

  @IsOptional()
  @Transform(
    ({ value }: { value: unknown }) => value === true || value === 'true',
  )
  @IsBoolean()
  meus?: boolean;

  @IsOptional()
  @IsUUID()
  responsavelId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  busca?: string;
}

export class MoverLeadDto {
  @IsInt()
  estagioId: number;
}

export class PerderLeadDto {
  @IsString()
  @IsNotEmpty({ message: 'Informe o motivo da perda.' })
  @MaxLength(100)
  motivo: string;

  @IsOptional()
  @textoOuNulo()
  @IsString()
  @MaxLength(2000)
  observacao?: string | null;
}

export class ContatoDto {
  @IsIn(TIPOS_CONTATO)
  tipo: (typeof TIPOS_CONTATO)[number];

  @IsString()
  @IsNotEmpty({ message: 'Escreva o que foi tratado.' })
  @MaxLength(5000)
  texto: string;
}

export class EstagioDto {
  @IsString()
  @IsNotEmpty({ message: 'Informe o nome do estágio.' })
  @MaxLength(60)
  nome: string;

  @Matches(/^#[0-9a-fA-F]{6}$/, { message: 'Cor inválida.' })
  cor: string;

  @IsBoolean()
  ativo: boolean;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsIn(['contratado', 'perdido'])
  fechamento?: 'contratado' | 'perdido' | null;
}

export class OrdemEstagiosDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @IsInt({ each: true })
  ids: number[];
}

export class MensagemDto {
  @IsString()
  @IsNotEmpty({ message: 'Informe o título.' })
  @MaxLength(100)
  titulo: string;

  @IsString()
  @IsNotEmpty({ message: 'Escreva o texto da mensagem.' })
  @MaxLength(5000)
  texto: string;

  @IsOptional()
  @textoOuNulo()
  @IsString()
  @MaxLength(2000)
  assinatura?: string | null;
}

export class EnviarDto {
  @IsIn(['whatsapp', 'email'])
  canal: 'whatsapp' | 'email';

  /** Para quem: os leads escolhidos, ou todos os leads de um estágio (coluna). */
  @ValidateIf((o: EnviarDto) => o.estagioId === undefined)
  @IsArray()
  @ArrayMinSize(1, { message: 'Escolha para quem enviar.' })
  @ArrayMaxSize(200)
  @IsInt({ each: true })
  leadIds?: number[];

  @IsOptional()
  @IsInt()
  estagioId?: number;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  assunto?: string;

  @IsString()
  @IsNotEmpty({ message: 'Escreva a mensagem.' })
  @MaxLength(5000)
  texto: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  assinatura?: string;
}

export class RedesConfigDto {
  @IsIn(['fixo', 'rodizio'])
  distribuicao: 'fixo' | 'rodizio';

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsUUID()
  responsavelPadraoId?: string | null;

  @IsArray()
  @ArrayMaxSize(100)
  @IsUUID('all', { each: true })
  rodizio: string[];

  @IsOptional()
  @textoOuNulo()
  @IsString()
  @MaxLength(200)
  siteUrl?: string | null;
}

/** O que o formulário do site manda (nomes de campo fixos, ver a tela Redes sociais). */
export class EntradaSiteDto {
  @IsString()
  @MaxLength(200)
  chave: string;

  @IsString()
  @IsNotEmpty({ message: 'Informe o nome.' })
  @MaxLength(200)
  nome: string;

  @IsOptional()
  @textoOuNulo()
  @IsString()
  @MaxLength(200)
  email?: string | null;

  @IsOptional()
  @textoOuNulo()
  @IsString()
  @MaxLength(20)
  celular?: string | null;

  @IsOptional()
  @textoOuNulo()
  @IsString()
  @MaxLength(200)
  assunto?: string | null;

  @IsOptional()
  @textoOuNulo()
  @IsString()
  @MaxLength(5000)
  mensagem?: string | null;
}
