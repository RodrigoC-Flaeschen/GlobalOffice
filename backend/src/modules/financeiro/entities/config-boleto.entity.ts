/*
 * ConfigBoletoEntity — configurações de emissão de boletos (banco/cedente/API) do tenant.
 * Tabela: fin_config_boletos
 * Suporta soft delete via deleted_at e isolamento multi-tenant via tenant_id.
 */
import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('fin_config_boletos')
export class ConfigBoletoEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: true })
  tenantId: string | null;

  @Column({ type: 'varchar', length: 50, nullable: true })
  modelo: string | null;

  @Column({ name: 'numero_banco', type: 'varchar', length: 20, nullable: true })
  numeroBanco: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  banco: string | null;

  @Column({ type: 'varchar', length: 50, nullable: true })
  convenio: string | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  agencia: string | null;

  @Column({ name: 'cod_cedente', type: 'varchar', length: 30, nullable: true })
  codCedente: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  cedente: string | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  carteira: string | null;

  @Column({ type: 'varchar', length: 10, nullable: true })
  variacao: string | null;

  @Column({ name: 'especie_doc', type: 'varchar', length: 30, nullable: true })
  especieDoc: string | null;

  @Column({ name: 'local_pagamento', type: 'varchar', length: 200, nullable: true })
  localPagamento: string | null;

  @Column({ type: 'varchar', length: 10, nullable: true })
  aceite: string | null;

  @Column({ name: 'numero_contrato', type: 'varchar', length: 50, nullable: true })
  numeroContrato: string | null;

  @Column({ name: 'instrucoes_gerais', type: 'text', nullable: true })
  instrucoesGerais: string | null;

  @Column({ name: 'tipo_multa', type: 'varchar', length: 30, nullable: true })
  tipoMulta: string | null;

  @Column({ name: 'valor_multa', type: 'decimal', precision: 14, scale: 2, default: 0 })
  valorMulta: number;

  @Column({ name: 'prazo_multa_dias', type: 'int', default: 0 })
  prazoMultaDias: number;

  @Column({ name: 'tipo_juros', type: 'varchar', length: 30, nullable: true })
  tipoJuros: string | null;

  @Column({ name: 'valor_juros', type: 'decimal', precision: 14, scale: 2, default: 0 })
  valorJuros: number;

  @Column({ name: 'prazo_juros_dias', type: 'int', default: 0 })
  prazoJurosDias: number;

  @Column({ name: 'usa_api', type: 'boolean', default: false })
  usaApi: boolean;

  @Column({ name: 'client_id', type: 'varchar', length: 200, nullable: true })
  clientId: string | null;

  @Column({ name: 'opcao_pix', type: 'varchar', length: 30, nullable: true })
  opcaoPix: string | null;

  @Column({ name: 'client_secret', type: 'varchar', length: 200, nullable: true })
  clientSecret: string | null;

  @Column({ name: 'key_user', type: 'varchar', length: 200, nullable: true })
  keyUser: string | null;

  @Column({ name: 'texto_alternativo_email', type: 'text', nullable: true })
  textoAlternativoEmail: string | null;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
