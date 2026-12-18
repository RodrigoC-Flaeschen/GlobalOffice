/*
 * Registro das alterações feitas com autorização do gerente (ex.: valor de boleto).
 * Tabela: fin_autorizacoes_gerente
 */
import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity('fin_autorizacoes_gerente')
export class AutorizacaoGerenteEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 40 })
  acao: string;

  @Column({ name: 'referencia_id', type: 'int' })
  referenciaId: number;

  @Column({
    name: 'valor_anterior',
    type: 'numeric',
    precision: 14,
    scale: 2,
    nullable: true,
  })
  valorAnterior: string | null;

  @Column({
    name: 'valor_novo',
    type: 'numeric',
    precision: 14,
    scale: 2,
    nullable: true,
  })
  valorNovo: string | null;

  @Column({ name: 'solicitado_por', type: 'uuid', nullable: true })
  solicitadoPor: string | null;

  @Column({ name: 'autorizado_por', type: 'uuid', nullable: true })
  autorizadoPor: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
