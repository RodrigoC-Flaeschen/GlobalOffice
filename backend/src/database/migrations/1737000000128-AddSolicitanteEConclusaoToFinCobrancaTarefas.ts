import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddSolicitanteEConclusaoToFinCobrancaTarefas1737000000128
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE fin_cobranca_tarefas
        ADD COLUMN IF NOT EXISTS solicitante VARCHAR(200) NULL,
        ADD COLUMN IF NOT EXISTS data_conclusao DATE NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE fin_cobranca_tarefas
        DROP COLUMN IF EXISTS solicitante,
        DROP COLUMN IF EXISTS data_conclusao
    `);
  }
}
