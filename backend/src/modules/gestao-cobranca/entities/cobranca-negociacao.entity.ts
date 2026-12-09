import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('fin_cobranca_negociacoes')
export class CobrancaNegociacaoEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: true })
  tenantId: string | null;

  @Column({ name: 'cobranca_id', type: 'int' })
  cobrancaId: number;

  @Column({ name: 'data_negociacao', type: 'date' })
  dataNegociacao: string;

  @Column({ name: 'quantidade_parcelas', type: 'int' })
  quantidadeParcelas: number;

  @Column({ name: 'valor_total', type: 'decimal', precision: 15, scale: 2 })
  valorTotal: number;

  @Column({
    name: 'valor_extra',
    type: 'decimal',
    precision: 15,
    scale: 2,
    default: 0,
  })
  valorExtra: number;

  @Column({
    name: 'valor_extra_descricao',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  valorExtraDescricao: string | null;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
