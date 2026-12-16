/*
 * Cobranças/Execuções: devedor (uma pessoa do cadastro) de um credor e as parcelas da
 * dívida. Valores em numeric: o TypeORM devolve como texto, sem perder centavos.
 */
import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('jur_devedores')
export class DevedorEntity {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'pessoa_id', type: 'int' }) pessoaId: number;
  @Column({ name: 'credor_id', type: 'int', nullable: true })
  credorId: number | null;
  @Column({ type: 'varchar', length: 30, nullable: true }) matricula:
    | string
    | null;
  @Column({ type: 'char', length: 2, nullable: true }) uf: string | null;
  @Column({ name: 'grupo_id', type: 'int', nullable: true })
  grupoId: number | null;
  @Column({ name: 'processo_id', type: 'int', nullable: true })
  processoId: number | null;
  @Column({ name: 'data_ajuizamento', type: 'date', nullable: true })
  dataAjuizamento: string | null;
  @Column({ type: 'text', nullable: true }) observacoes: string | null;
  @Column({ name: 'created_by', type: 'uuid', nullable: true })
  createdBy: string | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz' })
  deletedAt: Date | null;
}

@Entity('jur_devedor_dividas')
export class DividaEntity {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'devedor_id', type: 'int' }) devedorId: number;
  @Column({ type: 'char', length: 7, nullable: true }) competencia:
    | string
    | null;
  @Column({ type: 'date' }) vencimento: string;
  @Column({ type: 'numeric', precision: 15, scale: 2 }) valor: string | number;
  @Column({ type: 'varchar', length: 200, nullable: true }) observacao:
    | string
    | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
