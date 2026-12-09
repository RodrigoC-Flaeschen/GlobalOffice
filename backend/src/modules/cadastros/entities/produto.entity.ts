import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

@Entity('produtos')
export class ProdutoEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: false })
  tenantId: string;

  @Column({ type: 'varchar', length: 50, nullable: true })
  codigo: string | null;

  @Column({ name: 'tipo_tributacao', type: 'varchar', length: 20, nullable: true })
  tipoTributacao: string | null;

  @Column({ type: 'varchar', length: 300 })
  descricao: string;

  @Column({ name: 'plano_contas', type: 'varchar', length: 300, nullable: true })
  planoContas: string | null;

  @Column({ type: 'varchar', length: 50, nullable: true })
  unidade: string | null;

  @Column({ type: 'varchar', length: 50, nullable: true })
  cfop: string | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  ncm: string | null;

  @Column({ type: 'numeric', precision: 15, scale: 2, nullable: true })
  valor: number | null;

  @Column({ type: 'varchar', length: 10, nullable: true })
  moeda: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  csosn: string | null;

  @Column({ name: 'icms_pct', type: 'numeric', precision: 7, scale: 4, nullable: true })
  icmsPct: number | null;

  @Column({ name: 'cst_icms', type: 'varchar', length: 200, nullable: true })
  cstIcms: string | null;

  @Column({ name: 'reducao_pct', type: 'numeric', precision: 7, scale: 4, nullable: true })
  reducaoPct: number | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  reposicao: string | null;

  @Column({ name: 'pis_pct', type: 'numeric', precision: 7, scale: 4, nullable: true })
  pisPct: number | null;

  @Column({ name: 'cst_pis', type: 'varchar', length: 200, nullable: true })
  cstPis: string | null;

  @Column({ name: 'mva_st', type: 'numeric', precision: 7, scale: 4, nullable: true })
  mvaSt: number | null;

  @Column({ name: 'codigo_cest', type: 'varchar', length: 20, nullable: true })
  codigoCest: string | null;

  @Column({ name: 'cofins_pct', type: 'numeric', precision: 7, scale: 4, nullable: true })
  cofinsPct: number | null;

  @Column({ name: 'cst_cofins', type: 'varchar', length: 200, nullable: true })
  cstCofins: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  origem: string | null;

  @Column({ name: 'ipi_pct', type: 'numeric', precision: 7, scale: 4, nullable: true })
  ipiPct: number | null;

  @Column({ name: 'cst_ipi', type: 'varchar', length: 200, nullable: true })
  cstIpi: string | null;

  @Column({ type: 'varchar', length: 50, nullable: true })
  ean: string | null;

  @Column({ name: 'codigo_contabil', type: 'varchar', length: 100, nullable: true })
  codigoContabil: string | null;

  @Column({ name: 'historico_padrao', type: 'varchar', length: 300, nullable: true })
  historicoPadrao: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  marca: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  referencia: string | null;

  @Column({ name: 'photo_url', type: 'varchar', length: 500, nullable: true })
  photoUrl: string | null;

  // Legacy
  @Column({ name: 'valor_unitario', type: 'decimal', precision: 15, scale: 4, nullable: true, default: 0 })
  valorUnitario: number | null;

  @Column({ name: 'estoque_atual', type: 'int', nullable: true, default: 0 })
  estoqueAtual: number | null;

  @Column({ name: 'estoque_minimo', type: 'int', nullable: true, default: 0 })
  estoqueMinimo: number | null;

  @Column({ type: 'text', nullable: true })
  observacoes: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
