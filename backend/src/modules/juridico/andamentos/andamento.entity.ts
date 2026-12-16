/* Andamento do processo (tabela jur_andamentos). */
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

export const CORES_ANDAMENTO = ['preto', 'vermelho', 'azul', 'verde'] as const;
export type CorAndamento = (typeof CORES_ANDAMENTO)[number];
export const ORIGENS_ANDAMENTO = ['manual', 'robo', 'djen'] as const;
export type OrigemAndamento = (typeof ORIGENS_ANDAMENTO)[number];

@Entity('jur_andamentos')
export class AndamentoEntity {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'processo_id', type: 'int' }) processoId: number;
  @Column({ type: 'date' }) data: string;
  @Column({ type: 'time', nullable: true }) horario: string | null;
  @Column({ type: 'text' }) andamento: string;
  @Column({ type: 'text', nullable: true }) detalhamento: string | null;
  @Column({ type: 'text', nullable: true }) despacho: string | null;
  @Column({ type: 'varchar', length: 200, nullable: true })
  fonte: string | null;
  @Column({ type: 'varchar', length: 10, default: 'preto' })
  cor: CorAndamento;
  @Column({ type: 'varchar', length: 10, default: 'manual' })
  origem: OrigemAndamento;
  @Column({ type: 'boolean', default: true }) lido: boolean;
  @Column({ name: 'codigo_cnj', type: 'varchar', length: 20, nullable: true })
  codigoCnj: string | null;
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
