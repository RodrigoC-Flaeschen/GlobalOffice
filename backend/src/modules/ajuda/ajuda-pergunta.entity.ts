/*
 * Pergunta feita na Ajuda on-line (botão "?") e a resposta da IA.
 * Tabela: ajuda_perguntas
 */
import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity('ajuda_perguntas')
export class AjudaPerguntaEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'user_id', type: 'uuid', nullable: true })
  userId: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  tela: string | null;

  @Column({ type: 'varchar', length: 1000 })
  pergunta: string;

  @Column({ type: 'text', nullable: true })
  resposta: string | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  provedor: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
