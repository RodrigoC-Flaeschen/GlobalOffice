import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';

/** Aviso do sininho para um usuário (migration 163). */
@Entity('notificacoes')
export class NotificacaoEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  /** De onde veio o aviso (ex.: 'crm'). */
  @Column({ type: 'varchar', length: 30 })
  origem: string;

  @Column({ type: 'varchar', length: 200 })
  titulo: string;

  @Column({ type: 'varchar', length: 500, nullable: true })
  texto: string | null;

  /** Tela que o aviso abre ao ser clicado (caminho do app, ex.: /administrativo/crm/leads). */
  @Column({ type: 'varchar', length: 200, nullable: true })
  link: string | null;

  @Column({ name: 'lida_em', type: 'timestamptz', nullable: true })
  lidaEm: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
