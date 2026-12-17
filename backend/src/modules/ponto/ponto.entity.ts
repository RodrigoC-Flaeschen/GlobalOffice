/*
 * Controle de ponto: tabelas ponto_grades, ponto_config, ponto_registros e ponto_abonos
 * (ver migration 161).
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
import type { RegraFora, Turno } from './regras-ponto';

/** NUMERIC chega do driver como texto. */
const numero = {
  to: (v: number | null | undefined) => v,
  from: (v: string | null) => (v === null ? null : Number(v)),
};

@Entity('ponto_grades')
export class PontoGradeEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 100 })
  titulo: string;

  @Column({ type: 'jsonb', default: () => "'[]'::jsonb" })
  turnos: Turno[];

  @Column({ name: 'tolerancia_min', type: 'smallint', default: 10 })
  toleranciaMin: number;

  @Column({ name: 'extra_sabado', type: 'boolean', default: false })
  extraSabado: boolean;

  @Column({ name: 'extra_domingo', type: 'boolean', default: false })
  extraDomingo: boolean;

  @Column({ name: 'extra_feriado', type: 'boolean', default: false })
  extraFeriado: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}

@Entity('ponto_config')
export class PontoConfigEntity {
  @PrimaryColumn({ type: 'smallint', default: 1 })
  id: number;

  @Column({
    type: 'numeric',
    precision: 10,
    scale: 7,
    nullable: true,
    transformer: numero,
  })
  latitude: number | null;

  @Column({
    type: 'numeric',
    precision: 10,
    scale: 7,
    nullable: true,
    transformer: numero,
  })
  longitude: number | null;

  @Column({ name: 'raio_metros', type: 'int', default: 200 })
  raioMetros: number;

  @Column({
    name: 'regra_fora',
    type: 'varchar',
    length: 12,
    default: 'permite',
  })
  regraFora: RegraFora;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}

@Entity('ponto_registros')
export class PontoRegistroEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @Column({ name: 'data_hora', type: 'timestamptz' })
  dataHora: Date;

  @Column({
    type: 'numeric',
    precision: 10,
    scale: 7,
    nullable: true,
    transformer: numero,
  })
  latitude: number | null;

  @Column({
    type: 'numeric',
    precision: 10,
    scale: 7,
    nullable: true,
    transformer: numero,
  })
  longitude: number | null;

  @Column({ type: 'varchar', length: 10, default: 'batida' })
  origem: 'batida' | 'ajuste';

  @Column({ type: 'varchar', length: 10, default: 'valida' })
  situacao: 'valida' | 'pendente' | 'recusada';

  @Column({ type: 'text', nullable: true })
  motivo: string | null;

  @Column({ name: 'alterado_por', type: 'uuid', nullable: true })
  alteradoPor: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz' })
  deletedAt: Date | null;
}

@Entity('ponto_abonos')
export class PontoAbonoEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @Column({ type: 'date' })
  data: string;

  @Column({ type: 'smallint' })
  turno: number;

  @Column({ name: 'tipo_abono', type: 'varchar', length: 300 })
  tipoAbono: string;

  @Column({ type: 'text', nullable: true })
  observacao: string | null;

  @Column({ name: 'created_by', type: 'uuid', nullable: true })
  createdBy: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
