import { MigrationInterface, QueryRunner } from 'typeorm';

/*
 * Tabela que guarda as linhas do extrato bancário importadas de arquivos
 * OFX, usadas na tela de Conciliação Bancária.
 */
export class CreateFinExtratoBancarioTable1737000000092
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS fin_extrato_bancario (
        id            SERIAL PRIMARY KEY,
        tenant_id     UUID NULL,
        conta_id      INTEGER NOT NULL,
        data          DATE NOT NULL,
        descricao     VARCHAR(500) NULL,
        valor         DECIMAL(14,2) NOT NULL DEFAULT 0,
        fitid         VARCHAR(100) NULL,
        conciliado    BOOLEAN NOT NULL DEFAULT false,
        deleted_at    TIMESTAMPTZ NULL,
        created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_fin_extrato_bancario_conta ON fin_extrato_bancario(conta_id);`);
    // Evita importar a mesma transação duas vezes na mesma conta (o FITID é o identificador único de cada lançamento dentro do arquivo OFX).
    await queryRunner.query(`CREATE UNIQUE INDEX IF NOT EXISTS idx_fin_extrato_bancario_conta_fitid ON fin_extrato_bancario(conta_id, fitid) WHERE fitid IS NOT NULL;`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS fin_extrato_bancario`);
  }
}
