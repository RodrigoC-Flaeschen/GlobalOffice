import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateFinUnidadesCobrancaTable1737000000112 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS fin_unidades_cobranca (
        id                     SERIAL PRIMARY KEY,
        tenant_id              UUID NULL,
        cliente_id             INTEGER NULL,
        cliente_nome           VARCHAR(200) NULL,
        identificacao_unidade  VARCHAR(255) NOT NULL,
        nome_contato           VARCHAR(200) NULL,
        cpf                    VARCHAR(20) NULL,
        tipo_contato           VARCHAR(50) NULL,
        cep                    VARCHAR(10) NULL,
        endereco               VARCHAR(255) NULL,
        numero                 VARCHAR(20) NULL,
        complemento            VARCHAR(100) NULL,
        bairro                 VARCHAR(100) NULL,
        cidade                 VARCHAR(100) NULL,
        uf                     VARCHAR(2) NULL,
        email                  VARCHAR(150) NULL,
        telefone               VARCHAR(20) NULL,
        celular                VARCHAR(20) NULL,
        observacoes            TEXT NULL,
        deleted_at             TIMESTAMPTZ NULL,
        created_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at             TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_fin_unidades_cobranca_tenant ON fin_unidades_cobranca(tenant_id)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS fin_unidades_cobranca`);
  }
}
