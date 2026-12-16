/* Financeiro do processo: lançamentos, acordos e andamentos do acordo. */
import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import type { Parcelamento } from './regras';

/** NUMERIC volta do Postgres como texto; aqui vira número. */
const numerico = {
  to: (v: number | null | undefined) => v,
  from: (v: string | null) => (v === null ? null : Number(v)),
};

@Entity('jur_lancamentos')
export class LancamentoEntity {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'processo_id', type: 'int' }) processoId: number;
  @Column({ type: 'char', length: 1 }) tipo: 'D' | 'C';
  @Column({ name: 'data_prevista', type: 'date' }) dataPrevista: string;
  @Column({
    name: 'valor_previsto',
    type: 'numeric',
    precision: 15,
    scale: 2,
    transformer: numerico,
  })
  valorPrevisto: number;
  @Column({ name: 'tipo_movimento_id', type: 'int', nullable: true })
  tipoMovimentoId: number | null;
  @Column({ type: 'text', nullable: true }) observacoes: string | null;
  @Column({ name: 'data_realizado', type: 'date', nullable: true })
  dataRealizado: string | null;
  @Column({
    name: 'valor_realizado',
    type: 'numeric',
    precision: 15,
    scale: 2,
    nullable: true,
    transformer: numerico,
  })
  valorRealizado: number | null;
  @Column({ name: 'data_autorizacao', type: 'date', nullable: true })
  dataAutorizacao: string | null;
  @Column({ name: 'autorizado_por', type: 'uuid', nullable: true })
  autorizadoPor: string | null;
  @Column({ name: 'created_by', type: 'uuid', nullable: true })
  createdBy: string | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz' })
  deletedAt: Date | null;
}

const valor = (name: string) =>
  Column({
    name,
    type: 'numeric',
    precision: 15,
    scale: 2,
    nullable: true,
    transformer: numerico,
  });

@Entity('jur_acordos')
export class AcordoEntity {
  @PrimaryGeneratedColumn() id: number;
  /** Sem processo: acordo extrajudicial com o devedor (Cobranças/Execuções). */
  @Column({ name: 'processo_id', type: 'int', nullable: true })
  processoId: number | null;
  @Column({ name: 'devedor_id', type: 'int', nullable: true })
  devedorId: number | null;
  @Column({ name: 'data_registro', type: 'date' }) dataRegistro: string;
  @valor('valor_inicial') valorInicial: number | null;
  @valor('valor_limite') valorLimite: number | null;
  @Column({ name: 'fase_id', type: 'int', nullable: true })
  faseId: number | null;
  @Column({ name: 'situacao_id', type: 'int', nullable: true })
  situacaoId: number | null;
  @Column({ type: 'text', nullable: true }) observacoes: string | null;
  @Column({ name: 'data_homologacao', type: 'date', nullable: true })
  dataHomologacao: string | null;
  @valor('valor_homologado') valorHomologado: number | null;
  @valor('valor_indenizacao') valorIndenizacao: number | null;
  @valor('valor_sucumbencia') valorSucumbencia: number | null;
  @Column({
    name: 'sentenca_nome',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  sentencaNome: string | null;
  @Column({
    name: 'sentenca_path',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  sentencaPath: string | null;
  @Column({
    name: 'sentenca_mime',
    type: 'varchar',
    length: 100,
    nullable: true,
  })
  sentencaMime: string | null;
  @Column({ name: 'sentenca_size', type: 'int', nullable: true })
  sentencaSize: number | null;
  @Column({ name: 'servico_id', type: 'int', nullable: true })
  servicoId: number | null;
  @Column({ name: 'forma_pagamento_id', type: 'int', nullable: true })
  formaPagamentoId: number | null;
  @Column({ name: 'modelo_boleto_id', type: 'int', nullable: true })
  modeloBoletoId: number | null;
  @Column({ name: 'escritorio_id', type: 'int', nullable: true })
  escritorioId: number | null;
  @Column({ name: 'envia_email', type: 'boolean', default: false })
  enviaEmail: boolean;
  @Column({ name: 'envia_whatsapp', type: 'boolean', default: false })
  enviaWhatsapp: boolean;
  @Column({ name: 'entrada_data', type: 'date', nullable: true })
  entradaData: string | null;
  @valor('entrada_valor') entradaValor: number | null;
  @Column({ type: 'jsonb', default: () => "'[]'" })
  parcelamentos: Parcelamento[];
  @Column({ name: 'receita_id', type: 'int', nullable: true })
  receitaId: number | null;
  @Column({ name: 'boletos_ids', type: 'jsonb', default: () => "'[]'" })
  boletosIds: number[];
  @Column({ name: 'created_by', type: 'uuid', nullable: true })
  createdBy: string | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz' })
  deletedAt: Date | null;
}

@Entity('jur_acordos_andamentos')
export class AndamentoAcordoEntity {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'acordo_id', type: 'int' }) acordoId: number;
  @Column({ type: 'date' }) data: string;
  @Column({ type: 'text' }) texto: string;
  @Column({ name: 'created_by', type: 'uuid', nullable: true })
  createdBy: string | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
