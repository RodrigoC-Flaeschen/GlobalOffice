import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Etapa B do alinhamento com o sistema antigo: reforma tributária (IBS/CBS) na NFS-e.
 *
 *   fin_config_nfse   configuração da NFS-e de cada empresa (a tela gravava nada),
 *                     com o bloco IBS/CBS: finalidade da emissão, regime de apuração
 *                     do Simples Nacional e % total de tributos do Simples.
 *   pessoas           operação com ente governamental, ente governamental (e descrição
 *                     quando "outro") e destinatário do serviço.
 *
 * Códigos do leiaute nacional da NFS-e (ver src/common/fiscal/reforma-tributaria.ts).
 * Tabelas do banco de cada cliente: sem tenant_id e sem RLS.
 */
export class EtapaBReformaTributariaNfse1737000000160 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS fin_config_nfse (
        id SERIAL PRIMARY KEY,
        empresa_id INTEGER NOT NULL UNIQUE REFERENCES empresas (id) ON DELETE CASCADE,
        municipio VARCHAR(100) NULL,
        ambiente VARCHAR(20) NOT NULL DEFAULT 'homologacao',
        usuario_webservice VARCHAR(100) NULL,
        senha_webservice TEXT NOT NULL DEFAULT '',
        serie_rps VARCHAR(10) NULL,
        proximo_numero_rps INTEGER NULL,
        aliquota_iss NUMERIC(5,2) NULL,
        codigo_servico VARCHAR(20) NULL,
        finalidade SMALLINT NOT NULL DEFAULT 0,
        regime_apuracao_sn SMALLINT NULL,
        percentual_tributos_sn NUMERIC(5,2) NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(`
      ALTER TABLE pessoas
        ADD COLUMN IF NOT EXISTS operacao_ente_gov SMALLINT NULL,
        ADD COLUMN IF NOT EXISTS ente_gov SMALLINT NULL,
        ADD COLUMN IF NOT EXISTS ente_gov_descricao VARCHAR(100) NULL,
        ADD COLUMN IF NOT EXISTS destinatario_servico SMALLINT NOT NULL DEFAULT 0
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE pessoas
        DROP COLUMN IF EXISTS destinatario_servico,
        DROP COLUMN IF EXISTS ente_gov_descricao,
        DROP COLUMN IF EXISTS ente_gov,
        DROP COLUMN IF EXISTS operacao_ente_gov
    `);
    await queryRunner.query(`DROP TABLE IF EXISTS fin_config_nfse`);
  }
}
