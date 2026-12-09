import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsEnum,
  IsBoolean,
  IsEmail,
  MaxLength,
  IsInt,
  MinLength,
  IsDateString,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { UserType, UserGender } from '../entities/user.entity';

const ALLOWED_USER_TYPES = { GERENTE: UserType.GERENTE, OPERADOR: UserType.OPERADOR } as const;

export class CreateUserDto {
  @ApiProperty()
  @IsString({ message: 'O nome deve ser um texto.' })
  @IsNotEmpty({ message: 'O nome é obrigatório.' })
  @MaxLength(150, { message: 'O nome deve ter no máximo 150 caracteres.' })
  nome: string;

  @ApiProperty()
  @IsString({ message: 'O login deve ser um texto.' })
  @IsNotEmpty({ message: 'O login é obrigatório.' })
  @MaxLength(150, { message: 'O login deve ter no máximo 150 caracteres.' })
  login: string;

  @ApiPropertyOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() || undefined : value))
  @IsEmail({}, { message: 'Informe um e-mail válido.' })
  @IsOptional()
  email?: string;

  @ApiPropertyOptional()
  @IsString({ message: 'O CPF deve ser um texto.' })
  @IsOptional()
  @MaxLength(14, { message: 'O CPF deve ter no máximo 14 caracteres.' })
  cpf?: string;

  @ApiProperty()
  @IsString({ message: 'A senha deve ser um texto.' })
  @IsNotEmpty({ message: 'A senha é obrigatória.' })
  @MinLength(6, { message: 'A senha deve ter no mínimo 6 caracteres.' })
  senha: string;

  @ApiPropertyOptional({
    enum: UserType,
    default: UserType.OPERADOR,
    description: 'Valores permitidos: gerente, operador.',
  })
  @IsEnum(ALLOWED_USER_TYPES, { message: 'Tipo de usuário inválido. Use gerente ou operador.' })
  @IsOptional()
  tipo?: typeof ALLOWED_USER_TYPES[keyof typeof ALLOWED_USER_TYPES];

  @ApiPropertyOptional()
  @IsInt({ message: 'O ID do perfil deve ser um número inteiro.' })
  @IsOptional()
  perfilId?: number;

  @ApiPropertyOptional()
  @IsBoolean({ message: 'O campo isController deve ser verdadeiro ou falso.' })
  @IsOptional()
  isController?: boolean;

  @ApiPropertyOptional()
  @IsBoolean({ message: 'O campo isActive deve ser verdadeiro ou falso.' })
  @IsOptional()
  isActive?: boolean;

  @ApiPropertyOptional()
  @IsDateString({}, { message: 'A data de expiração deve estar no formato AAAA-MM-DD.' })
  @IsOptional()
  dataExpiracao?: string;

  @ApiPropertyOptional()
  @IsOptional()
  horarioAcesso?: any;

  @ApiPropertyOptional({ enum: UserGender })
  @IsEnum(UserGender, { message: 'Sexo inválido. Use M ou F.' })
  @IsOptional()
  gender?: UserGender;

  @ApiPropertyOptional()
  @IsString({ message: 'A URL da foto deve ser um texto.' })
  @IsOptional()
  @MaxLength(500, { message: 'A URL da foto deve ter no máximo 500 caracteres.' })
  photoUrl?: string;

  @ApiPropertyOptional()
  @IsString({ message: 'O celular deve ser um texto.' })
  @IsOptional()
  @MaxLength(20, { message: 'O celular deve ter no máximo 20 caracteres.' })
  celular?: string;

  @ApiPropertyOptional()
  @IsString({ message: 'A cor destaque deve ser um texto.' })
  @IsOptional()
  @MaxLength(50, { message: 'A cor destaque deve ter no máximo 50 caracteres.' })
  corDestaque?: string;

  @ApiPropertyOptional()
  @IsString({ message: 'A lotação deve ser um texto.' })
  @IsOptional()
  @MaxLength(255, { message: 'A lotação deve ter no máximo 255 caracteres.' })
  lotacao?: string;

  @ApiPropertyOptional()
  @IsString({ message: 'A grade de horário deve ser um texto.' })
  @IsOptional()
  @MaxLength(255, { message: 'A grade de horário deve ter no máximo 255 caracteres.' })
  gradeHorario?: string;

  @ApiPropertyOptional()
  @IsString({ message: 'O grupo deve ser um texto.' })
  @IsOptional()
  @MaxLength(255, { message: 'O grupo deve ter no máximo 255 caracteres.' })
  limitarGrupo?: string;

  @ApiPropertyOptional()
  @IsString({ message: 'A empresa deve ser um texto.' })
  @IsOptional()
  @MaxLength(255, { message: 'A empresa deve ter no máximo 255 caracteres.' })
  empresa?: string;

  @ApiPropertyOptional()
  @IsString({ message: 'O escritório deve ser um texto.' })
  @IsOptional()
  @MaxLength(255, { message: 'O escritório deve ter no máximo 255 caracteres.' })
  escritorio?: string;

  @ApiPropertyOptional()
  @IsString({ message: 'O sindicato deve ser um texto.' })
  @IsOptional()
  @MaxLength(255, { message: 'O sindicato deve ter no máximo 255 caracteres.' })
  sindicato?: string;

  @ApiPropertyOptional()
  @IsInt({ message: 'O tempo de sessão deve ser um número inteiro.' })
  @IsOptional()
  sessaoMin?: number;

  @ApiPropertyOptional()
  @IsString({ message: 'O acesso de tarefas deve ser um texto.' })
  @IsOptional()
  @MaxLength(100, { message: 'O acesso de tarefas deve ter no máximo 100 caracteres.' })
  acessoTarefas?: string;

  @ApiPropertyOptional()
  @IsBoolean({ message: 'O campo editarAtendimento deve ser verdadeiro ou falso.' })
  @IsOptional()
  editarAtendimento?: boolean;

  @ApiPropertyOptional()
  @IsBoolean({ message: 'O campo editarAtendimentoFinanceiro deve ser verdadeiro ou falso.' })
  @IsOptional()
  editarAtendimentoFinanceiro?: boolean;

  @ApiPropertyOptional()
  @IsInt({ message: 'O ID da pessoa deve ser um número inteiro.' })
  @IsOptional()
  pessoaId?: number;

  @ApiPropertyOptional({ description: 'ID do tenant alvo — exclusivo para usuários master.' })
  @IsString({ message: 'O ID do tenant deve ser um texto.' })
  @IsOptional()
  targetTenantId?: string;

  @ApiPropertyOptional({ description: 'Módulos com acesso explícito para este usuário.' })
  @IsOptional()
  modulosAcesso?: string[] | null;

  @ApiPropertyOptional({ description: 'ID do calendário Google para integração.' })
  @IsString()
  @IsOptional()
  @MaxLength(255)
  googleCalendarId?: string | null;

  @ApiPropertyOptional({ description: 'Atalhos da tela principal para este usuário.' })
  @IsOptional()
  atalhos?: string[] | null;
}
