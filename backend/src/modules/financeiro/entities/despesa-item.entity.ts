/*
 * DespesaItemEntity — itens da compra de uma despesa.
 * Tabela: fin_despesas_itens
 * Relacionada à DespesaEntity via despesa_id.
 */
import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('fin_despesas_itens')
export class DespesaItemEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: true })
  tenantId: string | null;

  @Column({ name: 'despesa_id', type: 'int' })
  despesaId: number;

  @Column({ type: 'varchar', length: 50, nullable: true })
  codigo: string | null;

  @Column({ type: 'varchar', length: 300 })
  descricao: string;

  @Column({ type: 'varchar', length: 300, nullable: true })
  complemento: string | null;

  @Column({ type: 'varchar', length: 10, default: 'UN' })
  um: string;

  @Column({ type: 'decimal', precision: 15, scale: 3, default: 1 })
  qtd: number;

  @Column({ name: 'valor_unitario', type: 'decimal', precision: 15, scale: 2, default: 0 })
  valorUnitario: number;

  @Column({ name: 'valor_total', type: 'decimal', precision: 15, scale: 2, default: 0 })
  valorTotal: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
