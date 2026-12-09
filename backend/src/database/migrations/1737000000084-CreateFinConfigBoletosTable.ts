import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateFinConfigBoletosTable1737000000084 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS fin_config_boletos (
        id            SERIAL PRIMARY KEY,
        tenant_id     UUID NULL,
        banco         VARCHAR(100) NULL,
        agencia       VARCHAR(20) NULL,
        conta         VARCHAR(20) NULL,
        carteira      VARCHAR(20) NULL,
        convenio      VARCHAR(50) NULL,
        cedente       VARCHAR(200) NULL,
        cnpj_cedente  VARCHAR(20) NULL,
        instrucao1    VARCHAR(300) NULL,
        instrucao2    VARCHAR(300) NULL,
        deleted_at    TIMESTAMPTZ NULL,
        created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_fin_config_boletos_tenant ON fin_config_boletos(tenant_id);`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS fin_config_boletos`);
  }
}
