/* Rótulo e visibilidade de um campo do cadastro de processos (jur_config_campos_processo). */
import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';

@Entity('jur_config_campos_processo')
export class ConfigCampoProcessoEntity {
  @PrimaryColumn({ type: 'varchar', length: 40 }) campo: string;
  @Column({ type: 'varchar', length: 40, nullable: true }) rotulo:
    | string
    | null;
  @Column({ type: 'boolean', default: true }) visivel: boolean;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
