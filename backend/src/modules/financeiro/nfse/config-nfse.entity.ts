/*
 * Configuração da NFS-e de cada empresa (tabela fin_config_nfse), com o bloco
 * da reforma tributária (IBS/CBS). A senha do webservice fica criptografada.
 */
import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { secretColumn } from 'src/common/security/secret-box';

const numero = {
  to: (v: number | null | undefined) => v,
  from: (v: string | null) => (v === null ? null : Number(v)),
};

@Entity('fin_config_nfse')
export class ConfigNfseEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'empresa_id', type: 'int' })
  empresaId: number;

  @Column({ type: 'varchar', length: 100, nullable: true })
  municipio: string | null;

  @Column({ type: 'varchar', length: 20, default: 'homologacao' })
  ambiente: string;

  @Column({
    name: 'usuario_webservice',
    type: 'varchar',
    length: 100,
    nullable: true,
  })
  usuarioWebservice: string | null;

  @Column({
    name: 'senha_webservice',
    type: 'text',
    default: '',
    transformer: secretColumn,
  })
  senhaWebservice: string;

  @Column({ name: 'serie_rps', type: 'varchar', length: 10, nullable: true })
  serieRps: string | null;

  @Column({ name: 'proximo_numero_rps', type: 'int', nullable: true })
  proximoNumeroRps: number | null;

  @Column({
    name: 'aliquota_iss',
    type: 'numeric',
    precision: 5,
    scale: 2,
    nullable: true,
    transformer: numero,
  })
  aliquotaIss: number | null;

  @Column({
    name: 'codigo_servico',
    type: 'varchar',
    length: 20,
    nullable: true,
  })
  codigoServico: string | null;

  /** finNFSe: 0 regular, 1 crédito, 2 débito. */
  @Column({ type: 'smallint', default: 0 })
  finalidade: number;

  /** regApTribSN: só para empresa do Simples Nacional. */
  @Column({ name: 'regime_apuracao_sn', type: 'smallint', nullable: true })
  regimeApuracaoSn: number | null;

  @Column({
    name: 'percentual_tributos_sn',
    type: 'numeric',
    precision: 5,
    scale: 2,
    nullable: true,
    transformer: numero,
  })
  percentualTributosSn: number | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
