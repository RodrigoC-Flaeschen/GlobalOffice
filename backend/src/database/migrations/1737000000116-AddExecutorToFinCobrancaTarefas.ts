import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddExecutorToFinCobrancaTarefas1737000000116 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE fin_cobranca_tarefas ADD COLUMN IF NOT EXISTS executor VARCHAR(200) NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE fin_cobranca_tarefas DROP COLUMN IF EXISTS executor`);
  }
}
