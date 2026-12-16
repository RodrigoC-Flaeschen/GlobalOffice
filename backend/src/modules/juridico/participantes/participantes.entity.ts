/* Pré-participantes e tarefas vinculadas (tabelas jur_pre_participantes e jur_tarefas_vinculadas). */
import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import type { Pesquisa } from './regras';

export const DESTINOS = [
  'cliente',
  'adverso',
  'advogado',
  'advogado-contrario',
] as const;
export type Destino = (typeof DESTINOS)[number];
export const SITUACOES = ['pendente', 'cadastrado', 'descartado'] as const;
export type Situacao = (typeof SITUACOES)[number];

@Entity('jur_pre_participantes')
export class PreParticipanteEntity {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'publicacao_id', type: 'int', nullable: true })
  publicacaoId: number | null;
  @Column({ name: 'processo_id', type: 'int', nullable: true })
  processoId: number | null;
  @Column({ type: 'varchar', length: 300 }) nome: string;
  @Column({ type: 'varchar', length: 20, nullable: true })
  documento: string | null;
  @Column({ type: 'varchar', length: 100, nullable: true })
  tipo: string | null;
  @Column({ type: 'varchar', length: 12, default: 'pendente' })
  situacao: Situacao;
  @Column({ type: 'varchar', length: 20, nullable: true })
  destino: Destino | null;
  @Column({ name: 'destino_id', type: 'int', nullable: true })
  destinoId: number | null;
  @Column({ name: 'resolvido_em', type: 'timestamptz', nullable: true })
  resolvidoEm: Date | null;
  @Column({ name: 'resolvido_por', type: 'uuid', nullable: true })
  resolvidoPor: string | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz' })
  deletedAt: Date | null;
}

export const ORIGENS_TAREFA = ['processo', 'publicacao'] as const;
export type OrigemTarefa = (typeof ORIGENS_TAREFA)[number];

@Entity('jur_tarefas_vinculadas')
export class TarefaVinculadaEntity {
  @PrimaryGeneratedColumn() id: number;
  @Column({ type: 'varchar', length: 10 }) origem: OrigemTarefa;
  @Column({ type: 'varchar', length: 1000 }) texto: string;
  @Column({ name: 'fluxo_id', type: 'int' }) fluxoId: number;
  @Column({ type: 'varchar', length: 8, default: 'parcial' })
  pesquisa: Pesquisa;
  @Column({ name: 'created_by', type: 'uuid', nullable: true })
  createdBy: string | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz' })
  deletedAt: Date | null;
}
