/*
 * Global Chat: mensagem de um usuário para outro do mesmo cliente.
 * Tabela: chat_mensagens
 */
import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity('chat_mensagens')
export class ChatMensagemEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'de_id', type: 'uuid' })
  deId: string;

  @Column({ name: 'para_id', type: 'uuid' })
  paraId: string;

  @Column({ type: 'varchar', length: 2000 })
  texto: string;

  @Column({ name: 'lida_em', type: 'timestamptz', nullable: true })
  lidaEm: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
