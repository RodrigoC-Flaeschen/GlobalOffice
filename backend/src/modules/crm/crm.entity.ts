/*
 * CRM: tabelas crm_estagios, crm_leads, crm_contatos e crm_mensagens (migration 162).
 */
import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  PrimaryColumn,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import type { Fechamento, TipoContato } from './crm-regras';

const numero = {
  to: (v: number | null | undefined) => v,
  from: (v: string | null) => (v === null ? null : Number(v)),
};

@Entity('crm_estagios')
export class CrmEstagioEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 60 })
  nome: string;

  @Column({ type: 'varchar', length: 9, default: '#64748b' })
  cor: string;

  @Column({ type: 'smallint', default: 0 })
  ordem: number;

  @Column({ type: 'boolean', default: true })
  ativo: boolean;

  @Column({ type: 'varchar', length: 10, nullable: true })
  fechamento: Fechamento;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}

@Entity('crm_leads')
export class CrmLeadEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 200 })
  nome: string;

  @Column({ type: 'varchar', length: 2, default: 'pf' })
  tipo: 'pf' | 'pj';

  @Column({ name: 'cpf_cnpj', type: 'varchar', length: 20, nullable: true })
  cpfCnpj: string | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  celular: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  email: string | null;

  @Column({ type: 'varchar', length: 60, nullable: true })
  origem: string | null;

  @Column({
    name: 'indicado_por',
    type: 'varchar',
    length: 200,
    nullable: true,
  })
  indicadoPor: string | null;

  @Column({
    name: 'area_interesse',
    type: 'varchar',
    length: 100,
    nullable: true,
  })
  areaInteresse: string | null;

  @Column({ type: 'text', nullable: true })
  necessidade: string | null;

  @Column({
    name: 'valor_estimado',
    type: 'numeric',
    precision: 14,
    scale: 2,
    nullable: true,
    transformer: numero,
  })
  valorEstimado: number | null;

  @Column({ name: 'responsavel_id', type: 'uuid', nullable: true })
  responsavelId: string | null;

  @Column({ name: 'estagio_id', type: 'int' })
  estagioId: number;

  @Column({ name: 'proximo_contato', type: 'date', nullable: true })
  proximoContato: string | null;

  @Column({
    name: 'proxima_acao',
    type: 'varchar',
    length: 200,
    nullable: true,
  })
  proximaAcao: string | null;

  @Column({
    name: 'motivo_perda',
    type: 'varchar',
    length: 100,
    nullable: true,
  })
  motivoPerda: string | null;

  @Column({ name: 'observacao_perda', type: 'text', nullable: true })
  observacaoPerda: string | null;

  @Column({ name: 'fechado_em', type: 'timestamptz', nullable: true })
  fechadoEm: Date | null;

  /** O que a pessoa escreveu no formulário do site, cifrado (ver secret-box). */
  @Column({
    name: 'dados_formulario',
    type: 'text',
    nullable: true,
    select: false,
  })
  dadosFormulario: string | null;

  @Column({ name: 'pessoa_id', type: 'int', nullable: true })
  pessoaId: number | null;

  @Column({ name: 'created_by', type: 'uuid', nullable: true })
  createdBy: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz' })
  deletedAt: Date | null;
}

@Entity('crm_contatos')
export class CrmContatoEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'lead_id', type: 'int' })
  leadId: number;

  @Column({ type: 'varchar', length: 10 })
  tipo: TipoContato;

  @Column({ type: 'text' })
  texto: string;

  @Column({ name: 'user_id', type: 'uuid', nullable: true })
  userId: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}

@Entity('crm_mensagens')
export class CrmMensagemEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 100 })
  titulo: string;

  @Column({ type: 'text' })
  texto: string;

  @Column({ type: 'text', nullable: true })
  assinatura: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}

@Entity('crm_config')
export class CrmConfigEntity {
  @PrimaryColumn({ type: 'smallint', default: 1 })
  id: number;

  @Column({ type: 'varchar', length: 10, default: 'fixo' })
  distribuicao: 'fixo' | 'rodizio';

  @Column({ name: 'responsavel_padrao_id', type: 'uuid', nullable: true })
  responsavelPadraoId: string | null;

  @Column({ type: 'uuid', array: true, default: () => "'{}'" })
  rodizio: string[];

  @Column({ name: 'ultimo_rodizio_id', type: 'uuid', nullable: true })
  ultimoRodizioId: string | null;

  @Column({ name: 'site_url', type: 'varchar', length: 200, nullable: true })
  siteUrl: string | null;

  @Column({
    name: 'site_chave_hash',
    type: 'varchar',
    length: 64,
    nullable: true,
    select: false,
  })
  siteChaveHash: string | null;

  @Column({ name: 'site_chave_em', type: 'timestamptz', nullable: true })
  siteChaveEm: Date | null;

  @Column({ name: 'site_recebidos', type: 'int', default: 0 })
  siteRecebidos: number;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
