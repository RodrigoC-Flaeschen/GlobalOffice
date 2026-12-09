import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('fin_unidades_cobranca')
export class UnidadeCobrancaEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: true })
  tenantId: string | null;

  @Column({ name: 'cliente_id', type: 'int', nullable: true })
  clienteId: number | null;

  @Column({ name: 'cliente_nome', type: 'varchar', length: 200, nullable: true })
  clienteNome: string | null;

  @Column({ name: 'identificacao_unidade', type: 'varchar', length: 255 })
  identificacaoUnidade: string;

  @Column({ name: 'nome_contato', type: 'varchar', length: 200, nullable: true })
  nomeContato: string | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  cpf: string | null;

  @Column({ name: 'tipo_contato', type: 'varchar', length: 50, nullable: true })
  tipoContato: string | null;

  @Column({ type: 'varchar', length: 10, nullable: true })
  cep: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  endereco: string | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  numero: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  complemento: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  bairro: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  cidade: string | null;

  @Column({ type: 'varchar', length: 2, nullable: true })
  uf: string | null;

  @Column({ type: 'varchar', length: 150, nullable: true })
  email: string | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  telefone: string | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  celular: string | null;

  @Column({ type: 'text', nullable: true })
  observacoes: string | null;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
