/*
 * RascunhoParcelaEntity — parcelas de um rascunho.
 * Tabela: fin_rascunhos_parcelas
 * Relacionada à RascunhoEntity via rascunho_id.
 */
import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity('fin_rascunhos_parcelas')
export class RascunhoParcelaEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: true })
  tenantId: string | null;

  @Column({ name: 'rascunho_id', type: 'int' })
  rascunhoId: number;

  @Column({ name: 'numero_parcela', type: 'int', default: 1 })
  numeroParcela: number;

  @Column({ type: 'date' })
  vencimento: string;

  @Column({ type: 'decimal', precision: 15, scale: 2, default: 0 })
  valor: number;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
