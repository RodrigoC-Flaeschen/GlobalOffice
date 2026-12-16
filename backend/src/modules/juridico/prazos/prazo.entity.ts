/* Prazo judicial do processo (tabela jur_prazos). */
import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { ProcessoEntity } from '../processos/processo.entity';

/** Cores de destaque do prazo na lista e na Agenda. */
export const CORES_PRAZO = [
  'amarelo',
  'azul',
  'laranja',
  'marrom',
  'preto',
  'roxo',
  'turquesa',
  'verde',
  'vermelho',
] as const;
export type CorPrazo = (typeof CORES_PRAZO)[number];

@Entity('jur_prazos')
export class PrazoEntity {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'processo_id', type: 'int' }) processoId: number;
  @Column({ name: 'data_inicial', type: 'date', nullable: true })
  dataInicial: string | null;
  @Column({ type: 'int', nullable: true }) dias: number | null;
  @Column({ name: 'prazo_fatal', type: 'date' }) prazoFatal: string;
  @Column({ name: 'horario_fatal', type: 'time', nullable: true })
  horarioFatal: string | null;
  @Column({ name: 'prazo_desejado', type: 'date', nullable: true })
  prazoDesejado: string | null;
  @Column({ name: 'horario_desejado', type: 'time', nullable: true })
  horarioDesejado: string | null;
  @Column({ name: 'executor_id', type: 'uuid', nullable: true })
  executorId: string | null;
  @Column({ name: 'compromisso_id', type: 'int', nullable: true })
  compromissoId: number | null;
  @Column({ type: 'varchar', length: 10, nullable: true })
  cor: CorPrazo | null;
  @Column({ type: 'text', nullable: true }) detalhamento: string | null;
  @Column({ name: 'cumprido_em', type: 'date', nullable: true })
  cumpridoEm: string | null;
  @Column({ name: 'cumprimento_obs', type: 'text', nullable: true })
  cumprimentoObs: string | null;
  @Column({ name: 'publicacao_id', type: 'int', nullable: true })
  publicacaoId: number | null;
  @Column({ name: 'created_by', type: 'uuid', nullable: true })
  createdBy: string | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz' })
  deletedAt: Date | null;

  @ManyToOne(() => ProcessoEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'processo_id' })
  processo?: ProcessoEntity;
}
