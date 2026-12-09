import {
  Entity, PrimaryGeneratedColumn, Column, CreateDateColumn,
  UpdateDateColumn, ManyToOne, JoinColumn,
} from 'typeorm';
import { PessoaEntity } from './pessoa.entity';

@Entity('cliente_contratos')
export class ClienteContratoEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'pessoa_id', type: 'int' })
  pessoaId: number;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: false })
  tenantId: string;

  @Column({ name: 'status_contrato', type: 'varchar', default: 'ativo' })
  statusContrato: string;

  @Column({ name: 'dias_trial', type: 'int', nullable: true })
  diasTrial: number | null;

  @Column({ name: 'trial_inicio', type: 'timestamptz', nullable: true })
  trialInicio: Date | null;

  @Column({ name: 'mod_administrativo', type: 'boolean', default: false })
  modAdministrativo: boolean;

  @Column({ name: 'mod_financeiro', type: 'boolean', default: false })
  modFinanceiro: boolean;

  @Column({ name: 'mod_juridico', type: 'boolean', default: false })
  modJuridico: boolean;

  @Column({ name: 'processos_juridico', type: 'int', nullable: true })
  processosJuridico: number | null;

  @Column({ name: 'mod_djen', type: 'boolean', default: false })
  modDjen: boolean;

  @Column({ name: 'mod_whatsapp', type: 'boolean', default: false })
  modWhatsapp: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @ManyToOne(() => PessoaEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'pessoa_id' })
  pessoa: PessoaEntity;
}
