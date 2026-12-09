import { Column, Entity, PrimaryGeneratedColumn, CreateDateColumn, UpdateDateColumn } from 'typeorm';

@Entity('indices_correcao')
export class IndiceCorrecaoEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 20 })
  indice: string;

  @Column({ type: 'date' })
  mes: string;

  @Column({ type: 'double precision', default: 0 })
  percentual: number;

  @Column({ type: 'double precision', default: 1 })
  fator: number;

  @Column({ name: 'fator_acumulado', type: 'double precision', default: 1 })
  fatorAcumulado: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
