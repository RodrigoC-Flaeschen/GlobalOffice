/* Consultas salvas da Anamnese Jurídica (campos das abas e a última resposta da IA). */
import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import type { DadosAnamnese } from './campos';

@Entity('jur_anamneses')
export class AnamneseEntity {
  @PrimaryGeneratedColumn() id: number;
  @Column({ type: 'varchar', length: 120 }) referencia: string;
  @Column({ name: 'cliente_id', type: 'int', nullable: true })
  clienteId: number | null;
  @Column({ name: 'processo_id', type: 'int', nullable: true })
  processoId: number | null;
  @Column({ type: 'jsonb', default: () => "'{}'::jsonb" }) dados: DadosAnamnese;
  @Column({ type: 'text', nullable: true }) resposta: string | null;
  @Column({ name: 'respondido_em', type: 'timestamptz', nullable: true })
  respondidoEm: Date | null;
  @Column({ name: 'created_by', type: 'uuid', nullable: true })
  createdBy: string | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz' })
  deletedAt: Date | null;
}
