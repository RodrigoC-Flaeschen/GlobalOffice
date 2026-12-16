/* Cálculos de atualização monetária salvos (parâmetros e lançamentos). */
import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import type { LancamentoCalculo } from './atualizacao';
import type { ParametrosSalvos } from './dto/calculo.dto';

@Entity('jur_calculos')
export class CalculoEntity {
  @PrimaryGeneratedColumn() id: number;
  @Column({ type: 'varchar', length: 120 }) referencia: string;
  @Column({ name: 'cliente_id', type: 'int', nullable: true })
  clienteId: number | null;
  @Column({ name: 'processo_id', type: 'int', nullable: true })
  processoId: number | null;
  @Column({ type: 'jsonb' }) parametros: ParametrosSalvos;
  @Column({ type: 'jsonb', default: () => "'[]'::jsonb" })
  lancamentos: LancamentoCalculo[];
  @Column({ name: 'created_by', type: 'uuid', nullable: true })
  createdBy: string | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz' })
  deletedAt: Date | null;
}
