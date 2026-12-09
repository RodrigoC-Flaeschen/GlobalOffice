import { MigrationInterface, QueryRunner } from 'typeorm';

/*
 * Tabela de configuração de numeração de propostas — um registro por tenant,
 * usada na tela Financeiro > Acesso Direto > Controle de Propostas (botão "Numeração Atual").
 */
export class CreateFinConfigPropostasTable1737000000096
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS fin_config_propostas (
        id                 SERIAL PRIMARY KEY,
        tenant_id          UUID NULL,
        numero_atual       VARCHAR(30) NOT NULL DEFAULT '1',
        formato_numeracao  VARCHAR(100) NOT NULL DEFAULT 'PROP-{numero}/{ano}',
        deleted_at         TIMESTAMPTZ NULL,
        created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await queryRunner.query(`CREATE UNIQUE INDEX IF NOT EXISTS idx_fin_config_propostas_tenant ON fin_config_propostas(tenant_id) WHERE deleted_at IS NULL;`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS fin_config_propostas`);
  }
}
