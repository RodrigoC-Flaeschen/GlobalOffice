import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateFinConfigComissoesTable1737000000091
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS fin_config_comissoes (
        id                                    SERIAL PRIMARY KEY,
        tenant_id                             UUID NULL,
        vendedor_id                           INTEGER NULL,
        vendedor_nome                         VARCHAR(300) NULL,
        item_id                               INTEGER NULL,
        item_descricao                        VARCHAR(300) NULL,
        percentual_vendas                     DECIMAL(6,2) NOT NULL DEFAULT 0,
        percentual_contrato_entrada           DECIMAL(6,2) NOT NULL DEFAULT 0,
        percentual_contrato_segunda_parcela   DECIMAL(6,2) NOT NULL DEFAULT 0,
        percentual_contrato_parcelas          DECIMAL(6,2) NOT NULL DEFAULT 0,
        deleted_at                            TIMESTAMPTZ NULL,
        created_at                            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at                            TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_fin_config_comissoes_tenant ON fin_config_comissoes(tenant_id);`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS fin_config_comissoes`);
  }
}
