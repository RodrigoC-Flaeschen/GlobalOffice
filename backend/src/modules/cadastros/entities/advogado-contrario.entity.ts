import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

@Entity('advogados_contrarios')
export class AdvogadoContrarioEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: false })
  tenantId: string;

  @Column({ type: 'varchar', length: 300 })
  nome: string;

  @Column({ type: 'varchar', length: 50, nullable: true })
  oab: string | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  cpf: string | null;

  @Column({ type: 'varchar', length: 30, nullable: true })
  rg: string | null;

  // Pessoal
  @Column({ name: 'pess_cep', type: 'varchar', length: 10, nullable: true })
  pessCep: string | null;

  @Column({ name: 'pess_endereco', type: 'varchar', length: 300, nullable: true })
  pessEndereco: string | null;

  @Column({ name: 'pess_numero', type: 'varchar', length: 20, nullable: true })
  pessNumero: string | null;

  @Column({ name: 'pess_bairro', type: 'varchar', length: 200, nullable: true })
  pessBairro: string | null;

  @Column({ name: 'pess_cidade', type: 'varchar', length: 200, nullable: true })
  pessCidade: string | null;

  @Column({ name: 'pess_uf', type: 'varchar', length: 2, nullable: true })
  pessUf: string | null;

  @Column({ name: 'pess_email', type: 'varchar', length: 200, nullable: true })
  pessEmail: string | null;

  @Column({ name: 'pess_telefone', type: 'varchar', length: 30, nullable: true })
  pessTelefone: string | null;

  @Column({ name: 'pess_celular', type: 'varchar', length: 30, nullable: true })
  pessCelular: string | null;

  @Column({ name: 'pess_data_nascimento', type: 'date', nullable: true })
  pessDataNascimento: string | null;

  // Comercial
  @Column({ name: 'comm_escritorio', type: 'varchar', length: 300, nullable: true })
  commEscritorio: string | null;

  @Column({ name: 'comm_cnpj', type: 'varchar', length: 20, nullable: true })
  commCnpj: string | null;

  @Column({ name: 'comm_cep', type: 'varchar', length: 10, nullable: true })
  commCep: string | null;

  @Column({ name: 'comm_endereco', type: 'varchar', length: 300, nullable: true })
  commEndereco: string | null;

  @Column({ name: 'comm_numero', type: 'varchar', length: 20, nullable: true })
  commNumero: string | null;

  @Column({ name: 'comm_bairro', type: 'varchar', length: 200, nullable: true })
  commBairro: string | null;

  @Column({ name: 'comm_cidade', type: 'varchar', length: 200, nullable: true })
  commCidade: string | null;

  @Column({ name: 'comm_uf', type: 'varchar', length: 2, nullable: true })
  commUf: string | null;

  @Column({ name: 'comm_email', type: 'varchar', length: 200, nullable: true })
  commEmail: string | null;

  @Column({ name: 'comm_telefone', type: 'varchar', length: 30, nullable: true })
  commTelefone: string | null;

  @Column({ name: 'comm_celular', type: 'varchar', length: 30, nullable: true })
  commCelular: string | null;

  // Info adicionais
  @Column({ type: 'varchar', length: 200, nullable: true })
  especialidade: string | null;

  // Legacy (mantidos para compatibilidade)
  @Column({ type: 'varchar', length: 200, nullable: true })
  cidade: string | null;

  @Column({ type: 'varchar', length: 30, nullable: true })
  telefone: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  email: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
