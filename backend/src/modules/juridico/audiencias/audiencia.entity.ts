/* Audiência do processo (jur_audiencias) e suas testemunhas (jur_audiencia_testemunhas). */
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
import type { CorPrazo } from '../prazos/prazo.entity';

@Entity('jur_audiencias')
export class AudienciaEntity {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'processo_id', type: 'int' }) processoId: number;
  @Column({ type: 'date' }) data: string;
  @Column({ type: 'time' }) horario: string;
  @Column({ name: 'data_ar', type: 'date', nullable: true })
  dataAr: string | null;
  @Column({ name: 'horario_ar', type: 'time', nullable: true })
  horarioAr: string | null;
  @Column({ name: 'tipo_id', type: 'int' }) tipoId: number;
  @Column({ name: 'advogado_id', type: 'int', nullable: true })
  advogadoId: number | null;
  @Column({ name: 'operador_id', type: 'uuid', nullable: true })
  operadorId: string | null;
  @Column({ name: 'preposto_id', type: 'int', nullable: true })
  prepostoId: number | null;
  @Column({ name: 'prazo_id', type: 'int', nullable: true })
  prazoId: number | null;
  @Column({ type: 'varchar', length: 10, nullable: true })
  cor: CorPrazo | null;
  @Column({ type: 'text', nullable: true }) providencias: string | null;
  @Column({ name: 'realizada_por', type: 'uuid', nullable: true })
  realizadaPorId: string | null;
  @Column({ type: 'text', nullable: true }) relatorio: string | null;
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

@Entity('jur_audiencia_testemunhas')
export class TestemunhaEntity {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'audiencia_id', type: 'int' }) audienciaId: number;
  @Column({ type: 'varchar', length: 150 }) nome: string;
  @Column({ type: 'varchar', length: 200, nullable: true })
  email: string | null;
  @Column({ type: 'varchar', length: 20, nullable: true })
  telefone: string | null;
}
