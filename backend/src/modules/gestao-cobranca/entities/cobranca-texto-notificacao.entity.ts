import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('fin_cobranca_textos_notificacao')
export class CobrancaTextoNotificacaoEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: true })
  tenantId: string | null;

  @Column({ length: 200 })
  titulo: string;

  @Column({ name: 'ordem_disparo', type: 'int', nullable: true })
  ordemDisparo: number | null;

  @Column({ name: 'numero_repeticoes', type: 'int', nullable: true })
  numeroRepeticoes: number | null;

  @Column({ name: 'email_remetente_nome', type: 'varchar', length: 200, nullable: true })
  emailRemetenteNome: string | null;

  @Column({ name: 'email_remetente_conta', type: 'varchar', length: 200, nullable: true })
  emailRemetenteConta: string | null;

  @Column({ name: 'email_assunto', type: 'varchar', length: 255, nullable: true })
  emailAssunto: string | null;

  @Column({ name: 'email_mensagem', type: 'text', nullable: true })
  emailMensagem: string | null;

  @Column({ name: 'whatsapp_mensagem', type: 'text', nullable: true })
  whatsappMensagem: string | null;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
