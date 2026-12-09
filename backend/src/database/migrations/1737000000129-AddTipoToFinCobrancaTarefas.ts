import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddTipoToFinCobrancaTarefas1737000000129
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE fin_cobranca_tarefas
        ADD COLUMN IF NOT EXISTS tipo VARCHAR(100) NULL,
        ADD COLUMN IF NOT EXISTS unidade_cobranca_id INT NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE fin_cobranca_tarefas
        DROP COLUMN IF EXISTS tipo,
        DROP COLUMN IF EXISTS unidade_cobranca_id
    `);
  }
}
