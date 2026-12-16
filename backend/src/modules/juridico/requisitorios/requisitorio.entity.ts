/* Requisitórios (RPV / precatórios) e o histórico de eventos. */
import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import type { SituacaoRequisitorio, TipoRequisitorio } from './regras';

/** NUMERIC volta do Postgres como texto; aqui vira número. */
const numerico = {
  to: (v: number | null | undefined) => v,
  from: (v: string | null) => (v === null ? null : Number(v)),
};
const valor = (name: string) =>
  Column({
    name,
    type: 'numeric',
    precision: 15,
    scale: 2,
    nullable: true,
    transformer: numerico,
  });
const data = (name: string) => Column({ name, type: 'date', nullable: true });
const texto = (name: string, length = 255) =>
  Column({ name, type: 'varchar', length, nullable: true });

@Entity('jur_requisitorios')
export class RequisitorioEntity {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'processo_id', type: 'int' }) processoId: number;
  @Column({ name: 'cliente_id', type: 'int', nullable: true })
  clienteId: number | null;
  @Column({ type: 'varchar', length: 12 }) tipo: TipoRequisitorio;
  @Column({ type: 'varchar', length: 25 }) situacao: SituacaoRequisitorio;
  @Column({ name: 'data_situacao', type: 'date' }) dataSituacao: string;
  @data('data_expedicao') dataExpedicao: string | null;
  @texto('numero_requisicao', 60) numeroRequisicao: string | null;
  @valor('valor') valor: number | null;
  @Column({ type: 'boolean', default: false }) indicio: boolean;
  @Column({ name: 'executor_id', type: 'uuid', nullable: true })
  executorId: string | null;
  @Column({ type: 'text', nullable: true }) observacao: string | null;
  @texto('documento_nome') documentoNome: string | null;
  @texto('documento_path') documentoPath: string | null;
  @texto('documento_mime', 100) documentoMime: string | null;
  @Column({ name: 'documento_size', type: 'int', nullable: true })
  documentoSize: number | null;
  @Column({ name: 'alvara_publicacao_id', type: 'int', nullable: true })
  alvaraPublicacaoId: number | null;
  @data('data_baixa') dataBaixa: string | null;
  @valor('valor_levantado') valorLevantado: number | null;
  @Column({ name: 'observacao_baixa', type: 'text', nullable: true })
  observacaoBaixa: string | null;
  @Column({ name: 'baixa_por', type: 'uuid', nullable: true })
  baixaPor: string | null;
  @Column({ name: 'data_ultimo_email', type: 'timestamptz', nullable: true })
  dataUltimoEmail: Date | null;
  @Column({ name: 'created_by', type: 'uuid', nullable: true })
  createdBy: string | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz' })
  deletedAt: Date | null;
}

@Entity('jur_requisitorios_eventos')
export class EventoRequisitorioEntity {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'requisitorio_id', type: 'int' }) requisitorioId: number;
  @Column({ type: 'date' }) data: string;
  @Column({ type: 'varchar', length: 25 }) evento: string;
  @Column({ type: 'text', nullable: true }) descricao: string | null;
  @Column({ type: 'varchar', length: 30, default: 'manual' }) fonte: string;
  @Column({ name: 'publicacao_id', type: 'int', nullable: true })
  publicacaoId: number | null;
  @Column({ name: 'created_by', type: 'uuid', nullable: true })
  createdBy: string | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
