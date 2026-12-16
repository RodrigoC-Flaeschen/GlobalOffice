/* Preposto: quem representa o cliente na audiência (tabela jur_prepostos). */
import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('jur_prepostos')
export class PrepostoEntity {
  @PrimaryGeneratedColumn() id: number;
  @Column({ type: 'varchar', length: 150 }) nome: string;
  /** Só os números. */
  @Column({ type: 'varchar', length: 11, nullable: true }) cpf: string | null;
  @Column({ type: 'varchar', length: 20, nullable: true }) rg: string | null;
  @Column({ type: 'varchar', length: 200, nullable: true })
  endereco: string | null;
  @Column({ type: 'varchar', length: 20, nullable: true })
  numero: string | null;
  @Column({ type: 'varchar', length: 100, nullable: true })
  bairro: string | null;
  @Column({ type: 'varchar', length: 100, nullable: true })
  cidade: string | null;
  @Column({ type: 'char', length: 2, nullable: true }) uf: string | null;
  @Column({ type: 'varchar', length: 8, nullable: true }) cep: string | null;
  @Column({ type: 'varchar', length: 20, nullable: true }) fone: string | null;
  @Column({ type: 'varchar', length: 20, nullable: true })
  celular: string | null;
  @Column({ type: 'varchar', length: 200, nullable: true })
  email: string | null;
  @Column({ name: 'data_nascimento', type: 'date', nullable: true })
  dataNascimento: string | null;
  @Column({ type: 'text', nullable: true }) observacao: string | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz' })
  deletedAt: Date | null;
}
