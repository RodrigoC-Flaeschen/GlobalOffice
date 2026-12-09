/*
 * ConfigComissaoEntity — percentuais de comissão por vendedor/item do tenant.
 * Tabela: fin_config_comissoes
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

@Entity('fin_config_comissoes')
export class ConfigComissaoEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: true })
  tenantId: string | null;

  @Column({ name: 'vendedor_id', type: 'int', nullable: true })
  vendedorId: number | null;

  @Column({ name: 'vendedor_nome', type: 'varchar', length: 300, nullable: true })
  vendedorNome: string | null;

  @Column({ name: 'item_id', type: 'int', nullable: true })
  itemId: number | null;

  @Column({ name: 'item_descricao', type: 'varchar', length: 300, nullable: true })
  itemDescricao: string | null;

  @Column({ name: 'percentual_vendas', type: 'decimal', precision: 6, scale: 2, default: 0 })
  percentualVendas: number;

  @Column({ name: 'percentual_contrato_entrada', type: 'decimal', precision: 6, scale: 2, default: 0 })
  percentualContratoEntrada: number;

  @Column({ name: 'percentual_contrato_segunda_parcela', type: 'decimal', precision: 6, scale: 2, default: 0 })
  percentualContratoSegundaParcela: number;

  @Column({ name: 'percentual_contrato_parcelas', type: 'decimal', precision: 6, scale: 2, default: 0 })
  percentualContratoParcelas: number;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
