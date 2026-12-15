/*
 * EventosEntity — representa eventos do calendário do escritório.
 * global = true indica o catálogo de feriados administrado pela Qualidata.
 */
import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('eventos')
export class EventosEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'boolean', default: false })
  global: boolean;

  @Column({ type: 'varchar', length: 5, nullable: true })
  dia: string | null;

  @Column({ type: 'varchar', length: 300, nullable: true })
  evento: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
