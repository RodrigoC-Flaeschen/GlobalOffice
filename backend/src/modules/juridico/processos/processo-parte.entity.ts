/* Cliente ou parte contrária de um processo (tabela jur_processo_partes). */
import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { PessoaEntity } from 'src/modules/pessoas/entities/pessoa.entity';
import { ProcessoEntity } from './processo.entity';

export type Polo = 'cliente' | 'contraria';

@Entity('jur_processo_partes')
export class ProcessoParteEntity {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'processo_id', type: 'int' }) processoId: number;
  @Column({ type: 'varchar', length: 10 }) polo: Polo;
  @Column({ name: 'pessoa_id', type: 'int' }) pessoaId: number;
  @Column({ name: 'qualificacao_id', type: 'int', nullable: true })
  qualificacaoId: number | null;
  @Column({ type: 'boolean', default: false }) efetivado: boolean;
  @Column({ type: 'boolean', default: false }) principal: boolean;
  @Column({
    name: 'valor_causa',
    type: 'numeric',
    precision: 15,
    scale: 2,
    nullable: true,
  })
  valorCausa: string | number | null;
  @Column({ name: 'data_valor_causa', type: 'date', nullable: true })
  dataValorCausa: string | null;
  @Column({
    name: 'valor_economico',
    type: 'numeric',
    precision: 15,
    scale: 2,
    nullable: true,
  })
  valorEconomico: string | number | null;
  @Column({ name: 'data_valor_economico', type: 'date', nullable: true })
  dataValorEconomico: string | null;
  @Column({ name: 'data_entrega_documentacao', type: 'date', nullable: true })
  dataEntregaDocumentacao: string | null;
  @Column({ type: 'text', nullable: true }) observacoes: string | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @ManyToOne(() => ProcessoEntity, (p) => p.partes, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'processo_id' })
  processo?: ProcessoEntity;

  @ManyToOne(() => PessoaEntity)
  @JoinColumn({ name: 'pessoa_id' })
  pessoa?: PessoaEntity;
}
