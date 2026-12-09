import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

@Entity('servicos')
export class ServicoEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: false })
  tenantId: string;

  @Column({ type: 'varchar', length: 50, nullable: true })
  codigo: string | null;

  @Column({ type: 'varchar', length: 10, nullable: true })
  exigibilidade: string | null;

  @Column({ name: 'ident_nao_exigibilidade', type: 'varchar', length: 100, nullable: true })
  identNaoExigibilidade: string | null;

  @Column({ name: 'numero_processo', type: 'varchar', length: 100, nullable: true })
  numeroProcesso: string | null;

  @Column({ type: 'varchar', length: 300 })
  descricao: string;

  @Column({ name: 'plano_contas', type: 'varchar', length: 300, nullable: true })
  planoContas: string | null;

  @Column({ type: 'varchar', length: 50, nullable: true })
  cfop: string | null;

  @Column({ name: 'cod_servico', type: 'varchar', length: 100, nullable: true })
  codServico: string | null;

  @Column({ name: 'item_lista_servicos', type: 'varchar', length: 100, nullable: true })
  itemListaServicos: string | null;

  @Column({ name: 'codigo_nbs', type: 'varchar', length: 50, nullable: true })
  codigoNbs: string | null;

  @Column({ type: 'numeric', precision: 15, scale: 2, nullable: true })
  valor: number | null;

  @Column({ type: 'varchar', length: 10, nullable: true })
  moeda: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  csosn: string | null;

  @Column({ name: 'iss_pct', type: 'numeric', precision: 7, scale: 4, nullable: true })
  issPct: number | null;

  @Column({ name: 'pis_pct', type: 'numeric', precision: 7, scale: 4, nullable: true })
  pisPct: number | null;

  @Column({ name: 'cofins_pct', type: 'numeric', precision: 7, scale: 4, nullable: true })
  cofinsPct: number | null;

  @Column({ name: 'cst_pis', type: 'varchar', length: 200, nullable: true })
  cstPis: string | null;

  @Column({ name: 'cst_cofins', type: 'varchar', length: 200, nullable: true })
  cstCofins: string | null;

  @Column({ name: 'mva_st', type: 'numeric', precision: 7, scale: 4, nullable: true })
  mvaSt: number | null;

  @Column({ name: 'codigo_cest', type: 'varchar', length: 20, nullable: true })
  codigoCest: string | null;

  @Column({ name: 'cod_trib_nacional', type: 'varchar', length: 100, nullable: true })
  codTribNacional: string | null;

  @Column({ name: 'clas_trib_bscbs', type: 'varchar', length: 100, nullable: true })
  clasTribBscbs: string | null;

  @Column({ name: 'ibscbs_cst', type: 'varchar', length: 200, nullable: true })
  ibscbsCst: string | null;

  @Column({ name: 'cod_serv_trib_mun', type: 'varchar', length: 100, nullable: true })
  codServTribMun: string | null;

  @Column({ name: 'operacao_onerosa', type: 'boolean', nullable: true, default: false })
  operacaoOnerosa: boolean | null;

  @Column({ name: 'cst_ibs_cbs_trib_regular', type: 'varchar', length: 200, nullable: true })
  cstIbsCbsTribRegular: string | null;

  @Column({ name: 'clas_trib_trib_regular', type: 'varchar', length: 100, nullable: true })
  clasTribTribRegular: string | null;

  @Column({ name: 'credito_presumido', type: 'varchar', length: 100, nullable: true })
  creditoPresumido: string | null;

  @Column({ name: 'codigo_contabil', type: 'varchar', length: 100, nullable: true })
  codigoContabil: string | null;

  @Column({ name: 'historico_padrao', type: 'varchar', length: 300, nullable: true })
  historicoPadrao: string | null;

  // Legacy
  @Column({ name: 'conta_contabil', type: 'varchar', length: 200, nullable: true })
  contaContabil: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
