/*
 * EmpresaEntity — representa uma empresa no sistema GlobalOffice.
 * tenant_id é obrigatório; cada empresa pertence a um tenant específico.
 * A flag `principal` indica a empresa padrão do tenant.
 * Soft delete via deleted_at.
 */
import {
  Column,
  Entity,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity('empresas')
export class EmpresaEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @Column({ type: 'varchar', length: 20, nullable: true })
  cnpj: string | null;

  @Column({ type: 'boolean', default: false })
  principal: boolean;

  @Column({ type: 'text', nullable: true })
  logomarca: string | null;

  @Column({ name: 'razao_social', type: 'varchar', length: 200 })
  razaoSocial: string;

  @Column({ type: 'varchar', length: 200, nullable: true })
  fantasia: string | null;

  @Column({ name: 'inscricao_estadual', type: 'varchar', length: 50, nullable: true })
  inscricaoEstadual: string | null;

  @Column({ name: 'inscricao_municipal', type: 'varchar', length: 50, nullable: true })
  inscricaoMunicipal: string | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  cnae: string | null;

  @Column({ type: 'varchar', length: 10, nullable: true })
  cep: string | null;

  @Column({ type: 'varchar', length: 300, nullable: true })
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

  @Column({ name: 'cod_municipio', type: 'varchar', length: 20, nullable: true })
  codMunicipio: string | null;

  @Column({ name: 'email_financeiro', type: 'varchar', length: 200, nullable: true })
  emailFinanceiro: string | null;

  @Column({ type: 'varchar', length: 30, nullable: true })
  telefone: string | null;

  @Column({ name: 'regime_tributacao', type: 'varchar', length: 50, default: 'lucro_presumido' })
  regimeTributacao: string;

  @Column({ name: 'optante_sn', type: 'varchar', length: 30, default: 'nao_optante' })
  optanteSn: string;

  @Column({ name: 'email_contador', type: 'varchar', length: 200, nullable: true })
  emailContador: string | null;

  @Column({ name: 'cnpj_contador', type: 'varchar', length: 20, nullable: true })
  cnpjContador: string | null;

  @Column({ name: 'codigo_contabil', type: 'varchar', length: 50, nullable: true })
  codigoContabil: string | null;

  @Column({ name: 'envia_nfe_individuais', type: 'boolean', default: false })
  enviaNfeIndividuais: boolean;

  @Column({ name: 'texto_padrao_iss', type: 'text', nullable: true })
  textoPadraoIss: string | null;

  @Column({ name: 'cod_trib_municipio', type: 'varchar', length: 20, nullable: true })
  codTribMunicipio: string | null;

  @Column({ name: 'sociedade_uniprofissional', type: 'boolean', default: false })
  sociedadeUniprofissional: boolean;

  @Column({ name: 'email_alternativo', type: 'varchar', length: 200, nullable: true })
  emailAlternativo: string | null;

  @Column({ name: 'fluxo_cadastro_clientes', type: 'varchar', length: 100, nullable: true })
  fluxoCadastroClientes: string | null;

  @Column({ name: 'prazo_padrao', type: 'int', default: 0 })
  prazoPadrao: number;

  @Column({ name: 'texto_boas_vindas', type: 'text', nullable: true })
  textoBoasVindas: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt: Date | null;
}
