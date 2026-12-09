/*
 * PessoaContatoEntity — representa um contato vinculado a uma pessoa
 * Tabela: pessoa_contatos
 */

import { Column, Entity, ManyToOne, JoinColumn } from 'typeorm';
import { SuperEntity } from 'src/database/entities/super.entity';
import { PessoaEntity } from './pessoa.entity';

@Entity('pessoa_contatos')
export class PessoaContatoEntity extends SuperEntity {
  @Column({ name: 'pessoa_id' })
  pessoaId: number;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: false })
  tenantId: string;

  @Column({ type: 'varchar' })
  nome: string;

  @Column({ name: 'tipo_contato', type: 'varchar', nullable: true })
  tipoContato: string | null;

  @Column({ type: 'boolean', nullable: true, default: false })
  financeiro: boolean | null;

  @Column({ name: 'financeiro_nfe', type: 'boolean', nullable: true, default: false })
  financeiroNfe: boolean | null;

  @Column({ type: 'varchar', nullable: true })
  cep: string | null;

  @Column({ type: 'varchar', nullable: true })
  endereco: string | null;

  @Column({ type: 'varchar', nullable: true })
  complemento: string | null;

  @Column({ type: 'varchar', nullable: true })
  bairro: string | null;

  @Column({ type: 'varchar', nullable: true })
  cidade: string | null;

  @Column({ type: 'varchar', nullable: true })
  uf: string | null;

  @Column({ type: 'varchar', nullable: true })
  email: string | null;

  @Column({ type: 'varchar', nullable: true })
  telefone: string | null;

  @Column({ type: 'varchar', nullable: true })
  celular: string | null;

  @ManyToOne(() => PessoaEntity)
  @JoinColumn({ name: 'pessoa_id' })
  pessoa: PessoaEntity;
}
