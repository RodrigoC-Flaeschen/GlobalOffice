/* Advogado do escritório vinculado ao processo (tabela jur_processo_advogados). */
import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { AdvogadoEntity } from 'src/modules/cadastros/entities/advogado.entity';
import { ProcessoEntity } from './processo.entity';

export const CLASSIFICACOES_ADVOGADO = [
  'titular',
  'adjunto',
  'assistente',
  'revisor',
  'estagiario',
] as const;
export type ClassificacaoAdvogado = (typeof CLASSIFICACOES_ADVOGADO)[number];

@Entity('jur_processo_advogados')
export class ProcessoAdvogadoEntity {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'processo_id', type: 'int' }) processoId: number;
  @Column({ name: 'advogado_id', type: 'int' }) advogadoId: number;
  @Column({ type: 'varchar', length: 12, default: 'titular' })
  classificacao: ClassificacaoAdvogado;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @ManyToOne(() => ProcessoEntity, (p) => p.advogados, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'processo_id' })
  processo?: ProcessoEntity;

  @ManyToOne(() => AdvogadoEntity)
  @JoinColumn({ name: 'advogado_id' })
  advogado?: AdvogadoEntity;
}
