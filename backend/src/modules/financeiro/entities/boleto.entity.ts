/*
 * BoletoEntity — boletos emitidos/lançados para clientes.
 * Tabela: fin_boletos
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

@Entity('fin_boletos')
export class BoletoEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: true })
  tenantId: string | null;

  @Column({ name: 'data_emissao', type: 'date' })
  dataEmissao: string;

  @Column({ name: 'escritorio_id', type: 'int', nullable: true })
  escritorioId: number | null;

  @Column({ name: 'modelo_id', type: 'int', nullable: true })
  modeloId: number | null;

  @Column({ name: 'pessoa_id', type: 'int', nullable: true })
  pessoaId: number | null;

  @Column({ name: 'cliente_nome', type: 'varchar', length: 300, nullable: true })
  clienteNome: string | null;

  @Column({ name: 'item_venda', type: 'varchar', length: 300, nullable: true })
  itemVenda: string | null;

  @Column({ type: 'decimal', precision: 14, scale: 2, default: 0 })
  valor: number;

  @Column({ type: 'date', nullable: true })
  vencimento: string | null;

  @Column({ type: 'int', default: 0 })
  repeticao: number;

  @Column({ type: 'text', nullable: true })
  instrucoes: string | null;

  @Column({ name: 'enviar_email', type: 'boolean', default: false })
  enviarEmail: boolean;

  @Column({ name: 'permite_replicagem', type: 'boolean', default: false })
  permiteReplicagem: boolean;

  @Column({ name: 'email_alternativo', type: 'varchar', length: 200, nullable: true })
  emailAlternativo: string | null;

  @Column({ type: 'boolean', default: false })
  homologacao: boolean;

  @Column({ type: 'varchar', length: 50, nullable: true })
  opcao: string | null;

  @Column({ type: 'varchar', length: 20, default: 'Aberto' })
  status: string;

  @Column({ type: 'varchar', length: 50, nullable: true })
  nota: string | null;

  @Column({ type: 'varchar', length: 50, nullable: true })
  rps: string | null;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
