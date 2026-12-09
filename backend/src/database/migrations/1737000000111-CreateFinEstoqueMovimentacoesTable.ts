import { MigrationInterface, QueryRunner } from 'typeorm';

/*
 * Movimentações de estoque (Entrada / Saída / Transferência).
 * Ainda não existe cadastro de Depósitos no sistema — os campos
 * deposito/deposito_destino ficam como texto livre por enquanto.
 */
export class CreateFinEstoqueMovimentacoesTable1737000000111 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS fin_estoque_movimentacoes (
        id                 SERIAL PRIMARY KEY,
        tenant_id          UUID NULL,
        data               DATE NOT NULL,
        numero_documento   VARCHAR(50) NULL,
        tipo               VARCHAR(20) NOT NULL,
        historico          TEXT NULL,
        fornecedor_cliente VARCHAR(200) NULL,
        deposito           VARCHAR(200) NULL,
        deposito_destino   VARCHAR(200) NULL,
        produto_id         INTEGER NULL,
        produto_descricao  VARCHAR(255) NULL,
        quantidade         NUMERIC(15,3) NOT NULL DEFAULT 0,
        deleted_at         TIMESTAMPTZ NULL,
        created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_fin_estoque_mov_tenant ON fin_estoque_movimentacoes(tenant_id)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS fin_estoque_movimentacoes`);
  }
}
