/* Contratos de honorários e o vínculo das parcelas com o Financeiro. */
import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import type { StatusContrato } from './dto/honorarios.dto';
import type { TipoParcelaHonorarios } from './regras';

/** NUMERIC volta do Postgres como texto; aqui vira número. */
const numerico = {
  to: (v: number | null | undefined) => v,
  from: (v: string | null) => (v === null ? null : Number(v)),
};
const valor = (name: string, scale = 2) =>
  Column({
    name,
    type: 'numeric',
    precision: scale === 2 ? 15 : 7,
    scale,
    nullable: true,
    transformer: numerico,
  });
const data = (name: string) => Column({ name, type: 'date', nullable: true });
const ref = (name: string) => Column({ name, type: 'int', nullable: true });
const arquivo = (name: string, length = 255) =>
  Column({ name, type: 'varchar', length, nullable: true });

@Entity('jur_contratos_honorarios')
export class ContratoHonorariosEntity {
  @PrimaryGeneratedColumn() id: number;
  @Column({ type: 'varchar', length: 30 }) numero: string;
  @Column({ name: 'data_contrato', type: 'date' }) dataContrato: string;
  @Column({ type: 'varchar', length: 12, default: 'ativo' })
  status: StatusContrato;
  @ref('escritorio_id') escritorioId: number | null;
  @ref('processo_id') processoId: number | null;
  @Column({ name: 'cliente_id', type: 'int' }) clienteId: number;
  @ref('tipo_contrato_id') tipoContratoId: number | null;
  @ref('servico_id') servicoId: number | null;
  @Column({ type: 'text', nullable: true }) objeto: string | null;
  @Column({ type: 'text', nullable: true }) observacoes: string | null;
  @valor('exito_percentual', 4) exitoPercentual: number | null;
  @data('exito_previsao') exitoPrevisao: string | null;
  @valor('entrada_valor') entradaValor: number | null;
  @data('entrada_vencimento') entradaVencimento: string | null;
  @Column({ name: 'fixo_qtd', type: 'int', nullable: true })
  fixoQtd: number | null;
  @valor('fixo_valor') fixoValor: number | null;
  @data('fixo_primeiro_vencimento') fixoPrimeiroVencimento: string | null;
  @Column({ name: 'recorrente_dia', type: 'smallint', nullable: true })
  recorrenteDia: number | null;
  @valor('recorrente_valor') recorrenteValor: number | null;
  @data('recorrente_de') recorrenteDe: string | null;
  @data('recorrente_ate') recorrenteAte: string | null;
  @ref('modelo_boleto_id') modeloBoletoId: number | null;
  @Column({ name: 'envia_email', type: 'boolean', default: false })
  enviaEmail: boolean;
  @arquivo('documento_nome') documentoNome: string | null;
  @arquivo('documento_path') documentoPath: string | null;
  @arquivo('documento_mime', 100) documentoMime: string | null;
  @Column({ name: 'documento_size', type: 'int', nullable: true })
  documentoSize: number | null;
  @ref('receita_id') receitaId: number | null;
  @Column({ name: 'created_by', type: 'uuid', nullable: true })
  createdBy: string | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz' })
  deletedAt: Date | null;
}

@Entity('jur_honorarios_parcelas')
export class ParcelaHonorariosEntity {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'contrato_id', type: 'int' }) contratoId: number;
  @Column({ type: 'varchar', length: 30 }) referencia: string;
  @Column({ type: 'varchar', length: 12 }) tipo: TipoParcelaHonorarios;
  @ref('receita_parcela_id') receitaParcelaId: number | null;
  @ref('boleto_id') boletoId: number | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
