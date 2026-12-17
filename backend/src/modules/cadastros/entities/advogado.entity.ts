import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

@Entity('advogados')
export class AdvogadoEntity {
  @PrimaryGeneratedColumn()
  id: number;

  // ── Dados principais ──────────────────────────────────────────────────────
  @Column({ type: 'varchar', length: 300 })
  nome: string;

  @Column({ type: 'varchar', length: 50, nullable: true })
  oab: string | null;

  /** Outras inscrições na OAB do mesmo advogado, ex.: "RJ123456, DF98765". */
  @Column({ name: 'oab_adicionais', type: 'text', nullable: true })
  oabAdicionais: string | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  cpf: string | null;

  @Column({ type: 'varchar', length: 30, nullable: true })
  rg: string | null;

  @Column({ type: 'varchar', length: 50, nullable: true })
  sigla: string | null;

  @Column({ name: 'receber_email_notif', type: 'boolean', default: false })
  receberEmailNotif: boolean;

  @Column({ name: 'tipo_notif', type: 'varchar', length: 20, nullable: true })
  tipoNotif: string | null;

  @Column({ name: 'email_notif', type: 'varchar', length: 200, nullable: true })
  emailNotif: string | null;

  // ── Dados pessoais ────────────────────────────────────────────────────────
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

  @Column({ name: 'pess_referencia', type: 'varchar', length: 300, nullable: true })
  pessReferencia: string | null;

  @Column({ name: 'pess_email', type: 'varchar', length: 200, nullable: true })
  pessEmail: string | null;

  @Column({ name: 'pess_telefone', type: 'varchar', length: 30, nullable: true })
  pessTelefone: string | null;

  @Column({ name: 'pess_celular', type: 'varchar', length: 30, nullable: true })
  pessCelular: string | null;

  @Column({ name: 'pess_data_nascimento', type: 'date', nullable: true })
  pessDataNascimento: string | null;

  // ── Dados comerciais ──────────────────────────────────────────────────────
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

  // ── Informações adicionais ────────────────────────────────────────────────
  @Column({ type: 'varchar', length: 200, nullable: true })
  area: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  classificacao: string | null;

  @Column({ type: 'text', nullable: true })
  especialidades: string | null;

  @Column({ name: 'usuarios_vinculados', type: 'text', nullable: true })
  usuariosVinculados: string | null;

  @Column({ name: 'valor_hora', type: 'decimal', precision: 12, scale: 2, nullable: true })
  valorHora: number | null;

  // ── Colunas legadas (mantidas para compatibilidade) ────────────────────────
  @Column({ type: 'varchar', length: 200, nullable: true })
  email: string | null;

  @Column({ type: 'varchar', length: 30, nullable: true })
  telefone: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  cidade: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
