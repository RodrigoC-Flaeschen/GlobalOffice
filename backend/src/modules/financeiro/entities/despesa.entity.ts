/*
 * DespesaEntity — registro de despesas financeiras do tenant.
 * Tabela: fin_despesas
 * Suporta soft delete via deleted_at e isolamento multi-tenant via tenant_id.
 */
import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('fin_despesas')
export class DespesaEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: false })
  tenantId: string;

  @Column({ name: 'data_compra', type: 'date' })
  dataCompra: string;

  @Column({ name: 'numero_documento', type: 'varchar', length: 50, nullable: true })
  numeroDocumento: string | null;

  @Column({ name: 'fornecedor_id', type: 'int', nullable: true })
  fornecedorId: number | null;

  @Column({ name: 'escritorio_id', type: 'int', nullable: true })
  escritorioId: number | null;

  @Column({ name: 'centro_custo_id', type: 'int', nullable: true })
  centroCustoId: number | null;

  @Column({ name: 'total_compra', type: 'decimal', precision: 15, scale: 2, default: 0 })
  totalCompra: number;

  @Column({ type: 'varchar', length: 20, default: 'aberto' })
  status: string;

  @Column({ type: 'text', nullable: true })
  observacoes: string | null;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
