import { Column, Entity, CreateDateColumn, PrimaryGeneratedColumn } from 'typeorm';

@Entity('whatsapp_logs')
export class WhatsappLogEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: false })
  tenantId: string;

  @Column({ length: 255, default: '' })
  emitente: string;

  @Column({ length: 50, default: '' })
  destinatario: string;

  @Column({ type: 'text', nullable: true })
  mensagem: string | null;

  @Column({ type: 'varchar', length: 500, nullable: true })
  arquivo: string | null;

  @Column({ name: 'solicitacao_at', type: 'timestamptz' })
  solicitacaoAt: Date;

  @Column({ name: 'envio_at', type: 'timestamptz', nullable: true })
  envioAt: Date | null;

  @Column({ length: 255, default: '' })
  ocorrencia: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
