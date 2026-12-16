import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';

const id = () => (alvo: object, chave: string) => {
  ApiPropertyOptional()(alvo, chave);
  IsOptional()(alvo, chave);
  Type(() => Number)(alvo, chave);
  IsInt()(alvo, chave);
  Min(1)(alvo, chave);
};

/** O que preencher no documento padronizado. */
export class GerarPeticaoDto {
  @ApiProperty({ description: 'Modelo do Editor de Documentos' })
  @Type(() => Number)
  @IsInt({ message: 'Escolha o documento padronizado.' })
  @Min(1, { message: 'Escolha o documento padronizado.' })
  modeloId: number;
  /** Devedor do Cadastro de devedores: traz o credor (cliente) e o processo ajuizado. */
  @id() devedorId?: number;
  @id() processoId?: number;
  @id() clienteId?: number;
  @id() acordoId?: number;
}

/** Documento pronto (editado e, se for o caso, assinado) guardado em Documentos Registrados. */
export class SalvarPeticaoDto {
  @ApiProperty()
  @IsString()
  @MaxLength(300)
  titulo: string;
  @ApiProperty({ description: 'HTML do documento' })
  @IsString()
  @MaxLength(5_000_000, { message: 'Documento grande demais (imagens).' })
  conteudo: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(300)
  cliente?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  processo?: string;
  @id() modeloId?: number;
}
