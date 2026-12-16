/* Publicações dos Diários e os cadastros de apoio (tabelas jur_publicacoes e jur_diarios_*). */
import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  PrimaryColumn,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export const STATUS_PUBLICACAO = [
  'recente',
  'analisada',
  'conferida',
  'baixada',
] as const;
export type StatusPublicacao = (typeof STATUS_PUBLICACAO)[number];

@Entity('jur_publicacoes')
export class PublicacaoEntity {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'processo_id', type: 'int', nullable: true })
  processoId: number | null;
  @Column({ name: 'advogado_id', type: 'int', nullable: true })
  advogadoId: number | null;
  @Column({ type: 'varchar', length: 500, nullable: true })
  advogado: string | null;
  @Column({ type: 'varchar', length: 30, nullable: true }) oab: string | null;
  @Column({ type: 'varchar', length: 200, nullable: true })
  diario: string | null;
  @Column({ type: 'varchar', length: 50, nullable: true })
  edicao: string | null;
  @Column({
    name: 'pagina_inicial',
    type: 'varchar',
    length: 20,
    nullable: true,
  })
  paginaInicial: string | null;
  @Column({ name: 'pagina_final', type: 'varchar', length: 20, nullable: true })
  paginaFinal: string | null;
  @Column({ name: 'data_publicacao', type: 'date' }) dataPublicacao: string;
  @Column({ name: 'data_divulgacao', type: 'date', nullable: true })
  dataDivulgacao: string | null;
  @Column({
    name: 'numero_processo',
    type: 'varchar',
    length: 40,
    nullable: true,
  })
  numeroProcesso: string | null;
  @Column({ type: 'varchar', length: 200, nullable: true })
  cidade: string | null;
  @Column({ type: 'char', length: 2, nullable: true }) uf: string | null;
  @Column({ type: 'varchar', length: 200, nullable: true })
  orgao: string | null;
  @Column({ type: 'varchar', length: 200, nullable: true }) vara: string | null;
  @Column({ type: 'text', nullable: true }) cabecalho: string | null;
  @Column({ type: 'text' }) conteudo: string;
  @Column({ type: 'varchar', length: 200, nullable: true })
  codigo: string | null;
  @Column({ type: 'varchar', length: 10, default: 'manual' })
  origem: 'manual' | 'robo' | 'djen';
  @Column({
    name: 'palavra_chave',
    type: 'varchar',
    length: 1000,
    nullable: true,
  })
  palavraChave: string | null;
  @Column({ type: 'varchar', length: 10, default: 'recente' })
  status: StatusPublicacao;
  @Column({ type: 'boolean', default: false }) lida: boolean;
  @Column({ name: 'analisada_em', type: 'timestamptz', nullable: true })
  analisadaEm: Date | null;
  @Column({ name: 'analisada_por', type: 'uuid', nullable: true })
  analisadaPor: string | null;
  @Column({ name: 'conferida_em', type: 'timestamptz', nullable: true })
  conferidaEm: Date | null;
  @Column({ name: 'conferida_por', type: 'uuid', nullable: true })
  conferidaPor: string | null;
  @Column({ name: 'baixada_em', type: 'timestamptz', nullable: true })
  baixadaEm: Date | null;
  @Column({ name: 'baixada_por', type: 'uuid', nullable: true })
  baixadaPor: string | null;
  @Column({ name: 'created_by', type: 'uuid', nullable: true })
  createdBy: string | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz' })
  deletedAt: Date | null;
}

@Entity('jur_publicacao_ocorrencias')
export class OcorrenciaPublicacaoEntity {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'publicacao_id', type: 'int' }) publicacaoId: number;
  @Column({ type: 'varchar', length: 200 }) ocorrencia: string;
  @Column({ type: 'text', nullable: true }) observacao: string | null;
  @Column({ name: 'usuario_id', type: 'uuid', nullable: true })
  usuarioId: string | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}

export const TIPOS_LISTA = [
  'destaque',
  'excecao-orgao',
  'excecao-vara',
] as const;
export type TipoLista = (typeof TIPOS_LISTA)[number];

@Entity('jur_diarios_listas')
export class ListaDiariosEntity {
  @PrimaryGeneratedColumn() id: number;
  @Column({ type: 'varchar', length: 20 }) tipo: TipoLista;
  @Column({ type: 'varchar', length: 200 }) texto: string;
  @Column({ type: 'varchar', length: 200, nullable: true })
  advogado: string | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz' })
  deletedAt: Date | null;
}

@Entity('jur_diarios_credenciados')
export class CredenciadoEntity {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'advogado_id', type: 'int' }) advogadoId: number;
  @Column({
    name: 'email_alternativo',
    type: 'varchar',
    length: 200,
    nullable: true,
  })
  emailAlternativo: string | null;
  @Column({ type: 'boolean', default: false }) titular: boolean;
  @Column({ name: 'chaves_envio', type: 'text', array: true, default: '{}' })
  chavesEnvio: string[];
  @Column({ name: 'chaves_bloqueio', type: 'text', array: true, default: '{}' })
  chavesBloqueio: string[];
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz' })
  deletedAt: Date | null;
}

@Entity('jur_diarios_config')
export class ConfigDiariosEntity {
  @PrimaryColumn({ type: 'int', default: 1 }) id: number;
  @Column({ name: 'cadastrar_processos', type: 'boolean', default: true })
  cadastrarProcessos: boolean;
  @Column({ name: 'captura_datajud', type: 'boolean', default: true })
  capturaDatajud: boolean;
  @Column({ name: 'captura_djen', type: 'boolean', default: true })
  capturaDjen: boolean;
  @Column({
    name: 'chave_busca_djen',
    type: 'varchar',
    length: 10,
    default: 'advogado',
  })
  chaveBuscaDjen: 'advogado' | 'parte';
  @Column({ name: 'ia_prazos', type: 'boolean', default: false })
  iaPrazos: boolean;
  @Column({ name: 'updated_by', type: 'uuid', nullable: true })
  updatedBy: string | null;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
