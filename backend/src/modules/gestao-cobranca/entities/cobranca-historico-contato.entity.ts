import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('fin_cobranca_historico_contatos')
export class CobrancaHistoricoContatoEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: true })
  tenantId: string | null;

  @Column({ name: 'cobranca_id', type: 'int' })
  cobrancaId: number;

  @Column({ type: 'date' })
  data: string;

  @Column({ type: 'varchar', length: 5, nullable: true })
  horario: string | null;

  @Column({ type: 'text' })
  detalhamento: string;

  @Column({ type: 'varchar', length: 200, nullable: true })
  operador: string | null;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
