import { Column, Entity } from 'typeorm';
import { SuperEntity } from 'src/database/entities/super.entity';

@Entity('pessoas')
export class PessoaEntity extends SuperEntity {
  @Column({ length: 2, default: 'pf' })
  tipo: string;

  @Column({ length: 200 })
  nome: string;

  @Column({ name: 'cpf_cnpj', length: 20, nullable: true })
  cpfCnpj: string;

  @Column({ name: 'razao_social', length: 200, nullable: true })
  razaoSocial: string;

  @Column({ length: 100, nullable: true })
  fantasia: string;

  @Column({ length: 40, nullable: true })
  tratamento: string;

  @Column({ length: 20, nullable: true })
  cep: string;

  @Column({ length: 300, nullable: true })
  endereco: string;

  @Column({ length: 20, nullable: true })
  numero: string;

  @Column({ length: 100, nullable: true })
  complemento: string;

  @Column({ length: 100, nullable: true })
  bairro: string;

  @Column({ length: 100, nullable: true })
  cidade: string;

  @Column({ length: 2, nullable: true })
  uf: string;

  @Column({ name: 'cod_municipio', length: 20, nullable: true })
  codMunicipio: string;

  @Column({ length: 200, nullable: true })
  email: string;

  @Column({ length: 20, nullable: true })
  telefone: string;

  @Column({ length: 20, nullable: true })
  celular: string;

  @Column({ length: 2, nullable: true })
  sexo: string;

  @Column({ name: 'data_nascimento', length: 10, nullable: true })
  dataNascimento: string;

  @Column({ name: 'estado_civil', length: 50, nullable: true })
  estadoCivil: string;

  @Column({ length: 40, nullable: true })
  profissao: string;

  @Column({ length: 80, nullable: true })
  naturalidade: string;

  @Column({ length: 80, nullable: true })
  nacionalidade: string;

  @Column({ length: 80, nullable: true })
  conjuge: string;

  @Column({ name: 'nascimento_conjuge', length: 10, nullable: true })
  nascimentoConjuge: string;

  @Column({ name: 'nome_mae', length: 200, nullable: true })
  nomeMae: string;

  @Column({ name: 'nome_pai', length: 200, nullable: true })
  nomePai: string;

  @Column({ length: 20, nullable: true })
  rg: string;

  @Column({ name: 'orgao_rg', length: 20, nullable: true })
  orgaoRg: string;

  @Column({ length: 20, nullable: true })
  ctps: string;

  @Column({ length: 20, nullable: true })
  nit: string;

  @Column({ length: 100, nullable: true })
  classificacao: string;

  @Column({ name: 'pasta_arq_fisico', length: 50, nullable: true })
  pastaArqFisico: string;

  @Column({ name: 'vendedor_parceiro', length: 100, nullable: true })
  vendedorParceiro: string;

  @Column({ name: 'ramo_atividade', length: 100, nullable: true })
  ramoAtividade: string;

  @Column({ name: 'tabela_honorarios', length: 100, nullable: true })
  tabelaHonorarios: string;

  @Column({ name: 'valor_hora', length: 20, nullable: true })
  valorHora: string;

  @Column({ length: 30, nullable: true })
  matricula: string;

  @Column({ name: 'contribuinte', length: 2, nullable: true })
  contribuinte: string;

  @Column({ length: 100, nullable: true })
  cnae: string;

  @Column({ length: 200, nullable: true })
  site: string;

  @Column({ length: 100, nullable: true })
  representante: string;

  @Column({ length: 80, nullable: true })
  cargo: string;

  @Column({ name: 'celular_representante', length: 20, nullable: true })
  celularRepresentante: string;

  @Column({ name: 'inscricao_estadual', length: 30, nullable: true })
  inscricaoEstadual: string;

  @Column({ name: 'inscricao_municipal', length: 30, nullable: true })
  inscricaoMunicipal: string;

  @Column({ name: 'codigo_contabil', length: 30, nullable: true })
  codigoContabil: string;

  @Column({ name: 'receber_email_nf', type: 'boolean', default: false })
  receberEmailNf: boolean;

  @Column({ name: 'retencao_iss', type: 'boolean', default: false })
  retencaoIss: boolean;

  @Column({ name: 'domicilio_exterior', type: 'boolean', default: false })
  domicilioExterior: boolean;

  // Reforma tributária (IBS/CBS) na NFS-e — códigos em src/common/fiscal/reforma-tributaria.ts
  @Column({ name: 'operacao_ente_gov', type: 'smallint', nullable: true })
  operacaoEnteGov: number | null;

  @Column({ name: 'ente_gov', type: 'smallint', nullable: true })
  enteGov: number | null;

  @Column({
    name: 'ente_gov_descricao',
    type: 'varchar',
    length: 100,
    nullable: true,
  })
  enteGovDescricao: string | null;

  @Column({ name: 'destinatario_servico', type: 'smallint', default: 0 })
  destinatarioServico: number;

  @Column({ name: 'tipo_cliente', type: 'boolean', default: false })
  tipoCliente: boolean;

  @Column({ name: 'tipo_fornecedor', type: 'boolean', default: false })
  tipoFornecedor: boolean;

  @Column({ name: 'tipo_vendedor', type: 'boolean', default: false })
  tipoVendedor: boolean;

  @Column({ name: 'tipo_auxiliar', type: 'boolean', default: false })
  tipoAuxiliar: boolean;

  @Column({ name: 'tipo_funcionario', type: 'boolean', default: false })
  tipoFuncionario: boolean;

  @Column({ name: 'tipo_parte_adversa', type: 'boolean', default: false })
  tipoParteAdversa: boolean;

  @Column({ type: 'text', nullable: true })
  observacoes: string;

  @Column({ type: 'boolean', default: true })
  ativo: boolean;

  // Índice usado para corrigir monetariamente os débitos de cobrança deste
  // cliente (ex.: INPC, IGPM, IPCA). Se vazio, usa o INPC como padrão.
  @Column({ name: 'indice_correcao', type: 'varchar', length: 20, nullable: true })
  indiceCorrecao: string | null;

  @Column({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt: Date | null;
}
