import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateFinRascunhosItensEParcelas1737000000132
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS fin_rascunhos_itens (
        id SERIAL PRIMARY KEY,
        tenant_id UUID NULL,
        rascunho_id INT NOT NULL,
        codigo VARCHAR(50) NULL,
        descricao VARCHAR(300) NOT NULL,
        complemento VARCHAR(300) NULL,
        um VARCHAR(10) NOT NULL DEFAULT 'UN',
        qtd DECIMAL(15,3) NOT NULL DEFAULT 1,
        valor_unitario DECIMAL(15,2) NOT NULL DEFAULT 0,
        valor_total DECIMAL(15,2) NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_fin_rascunhos_itens_rascunho ON fin_rascunhos_itens (rascunho_id)
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS fin_rascunhos_parcelas (
        id SERIAL PRIMARY KEY,
        tenant_id UUID NULL,
        rascunho_id INT NOT NULL,
        numero_parcela INT NOT NULL DEFAULT 1,
        vencimento DATE NOT NULL,
        valor DECIMAL(15,2) NOT NULL DEFAULT 0,
        deleted_at TIMESTAMPTZ NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_fin_rascunhos_parcelas_rascunho ON fin_rascunhos_parcelas (rascunho_id)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS fin_rascunhos_itens`);
    await queryRunner.query(`DROP TABLE IF EXISTS fin_rascunhos_parcelas`);
  }
}
