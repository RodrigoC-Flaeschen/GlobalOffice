import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('fin_estoque_movimentacoes')
export class EstoqueMovimentacaoEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: true })
  tenantId: string | null;

  @Column({ type: 'date' })
  data: string;

  @Column({ name: 'numero_documento', type: 'varchar', length: 50, nullable: true })
  numeroDocumento: string | null;

  @Column({ type: 'varchar', length: 20 })
  tipo: string;

  @Column({ type: 'text', nullable: true })
  historico: string | null;

  @Column({ name: 'fornecedor_cliente', type: 'varchar', length: 200, nullable: true })
  fornecedorCliente: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  deposito: string | null;

  @Column({ name: 'deposito_destino', type: 'varchar', length: 200, nullable: true })
  depositoDestino: string | null;

  @Column({ name: 'produto_id', type: 'int', nullable: true })
  produtoId: number | null;

  @Column({ name: 'produto_descricao', type: 'varchar', length: 255, nullable: true })
  produtoDescricao: string | null;

  @Column({ type: 'decimal', precision: 15, scale: 3, default: 0 })
  quantidade: number;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
