import { MigrationInterface, QueryRunner } from 'typeorm';

/*
 * fin_despesas_itens — itens da compra de uma despesa (aba "Ítens de compra"
 * da tela de Lançamento de Despesas). Cada item é gravado individualmente
 * (POST imediato) assim que o usuário clica em "Gravar item".
 */
export class CreateFinDespesasItensTable1737000000100 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS fin_despesas_itens (
        id                 SERIAL PRIMARY KEY,
        tenant_id          UUID NULL,
        despesa_id         INT NOT NULL REFERENCES fin_despesas(id) ON DELETE CASCADE,
        codigo             VARCHAR(50) NULL,
        descricao          VARCHAR(300) NOT NULL,
        complemento        VARCHAR(300) NULL,
        um                 VARCHAR(10) NOT NULL DEFAULT 'UN',
        qtd                NUMERIC(15,3) NOT NULL DEFAULT 1,
        valor_unitario     NUMERIC(15,2) NOT NULL DEFAULT 0,
        valor_total        NUMERIC(15,2) NOT NULL DEFAULT 0,
        created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_fin_despesas_itens_despesa ON fin_despesas_itens(despesa_id);`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS fin_despesas_itens`);
  }
}
