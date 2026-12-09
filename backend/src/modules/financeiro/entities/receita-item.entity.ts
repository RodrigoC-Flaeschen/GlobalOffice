/*
 * ReceitaItemEntity — itens da venda de uma receita.
 * Tabela: fin_receitas_itens
 * Relacionada à ReceitaEntity via receita_id.
 */
import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('fin_receitas_itens')
export class ReceitaItemEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: true })
  tenantId: string | null;

  @Column({ name: 'receita_id', type: 'int' })
  receitaId: number;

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

  @Column({ type: 'decimal', precision: 15, scale: 2, default: 0 })
  desconto: number;

  @Column({ name: 'valor_liquido', type: 'decimal', precision: 15, scale: 2, default: 0 })
  valorLiquido: number;

  @Column({ name: 'numero_pedido', type: 'varchar', length: 50, nullable: true })
  numeroPedido: string | null;

  @Column({ name: 'item_pedido', type: 'varchar', length: 50, nullable: true })
  itemPedido: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
