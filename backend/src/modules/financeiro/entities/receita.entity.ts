/*
 * ReceitaEntity — registro de receitas financeiras do tenant.
 * Tabela: fin_receitas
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

@Entity('fin_receitas')
export class ReceitaEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: false })
  tenantId: string;

  @Column({ type: 'date' })
  data: string;

  @Column({ name: 'numero_documento', type: 'varchar', length: 50, nullable: true })
  numeroDocumento: string | null;

  @Column({ name: 'cliente_id', type: 'int', nullable: true })
  clienteId: number | null;

  @Column({ name: 'escritorio_id', type: 'int', nullable: true })
  escritorioId: number | null;

  @Column({ name: 'total_liquido', type: 'decimal', precision: 15, scale: 2, default: 0 })
  totalLiquido: number;

  @Column({ type: 'varchar', length: 20, default: 'aberto' })
  status: string;

  @Column({ name: 'centro_custo_id', type: 'int', nullable: true })
  centroCustoId: number | null;

  @Column({ name: 'forma_pagamento_id', type: 'int', nullable: true })
  formaPagamentoId: number | null;

  @Column({ type: 'text', nullable: true })
  observacoes: string | null;

  @Column({ name: 'doc_interno', type: 'text', nullable: true })
  docInterno: string | null;

  @Column({ name: 'anexo_nome', type: 'varchar', length: 255, nullable: true })
  anexoNome: string | null;

  @Column({ name: 'anexo_path', type: 'varchar', length: 255, nullable: true })
  anexoPath: string | null;

  @Column({ name: 'anexo_size', type: 'int', nullable: true })
  anexoSize: number | null;

  @Column({ name: 'anexo_mime', type: 'varchar', length: 100, nullable: true })
  anexoMime: string | null;

  @Column({ type: 'varchar', length: 50, nullable: true })
  nota: string | null;

  @Column({ type: 'varchar', length: 50, nullable: true })
  rps: string | null;

  @Column({ name: 'modelo_id', type: 'int', nullable: true })
  modeloId: number | null;

  @Column({ type: 'boolean', default: false })
  homologacao: boolean;

  @Column({ type: 'varchar', length: 30, default: 'Pendente' })
  situacao: string;

  @Column({ name: 'tipo_operacao_id', type: 'int', nullable: true })
  tipoOperacaoId: number | null;

  @Column({ name: 'serie_id', type: 'int', nullable: true })
  serieId: number | null;

  @Column({ name: 'natureza_operacao_id', type: 'int', nullable: true })
  naturezaOperacaoId: number | null;

  @Column({ name: 'vendedor_id', type: 'int', nullable: true })
  vendedorId: number | null;

  @Column({ type: 'boolean', default: false })
  transmitida: boolean;

  @Column({ name: 'tipo_documento', type: 'varchar', length: 10, default: 'nfe' })
  tipoDocumento: string;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
