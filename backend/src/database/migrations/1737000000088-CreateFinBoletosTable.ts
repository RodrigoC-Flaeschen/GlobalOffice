import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateFinBoletosTable1737000000088 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS fin_boletos (
        id                            SERIAL PRIMARY KEY,
        tenant_id                     UUID NULL,
        data_emissao                  DATE NOT NULL DEFAULT CURRENT_DATE,
        escritorio_id                 INTEGER NULL,
        modelo_id                     INTEGER NULL,
        pessoa_id                     INTEGER NULL,
        cliente_nome                  VARCHAR(300) NULL,
        item_venda                    VARCHAR(300) NULL,
        valor                         DECIMAL(14,2) NOT NULL DEFAULT 0,
        vencimento                    DATE NULL,
        repeticao                     INTEGER NOT NULL DEFAULT 0,
        instrucoes                    TEXT NULL,
        enviar_email                  BOOLEAN NOT NULL DEFAULT false,
        permite_replicagem            BOOLEAN NOT NULL DEFAULT false,
        email_alternativo             VARCHAR(200) NULL,
        homologacao                   BOOLEAN NOT NULL DEFAULT false,
        opcao                         VARCHAR(50) NULL,
        status                        VARCHAR(20) NOT NULL DEFAULT 'Aberto',
        nota                          VARCHAR(50) NULL,
        rps                           VARCHAR(50) NULL,
        deleted_at                    TIMESTAMPTZ NULL,
        created_at                    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at                    TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_fin_boletos_tenant ON fin_boletos(tenant_id);`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS fin_boletos`);
  }
}
