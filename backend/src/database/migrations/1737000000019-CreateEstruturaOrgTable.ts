import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateEstruturaOrgTable1737000000019 implements MigrationInterface {
  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`
      CREATE TABLE IF NOT EXISTS estrutura_organizacional (
        id              SERIAL PRIMARY KEY,
        tenant_id       UUID          NULL,
        escritorio_id   INTEGER       NULL,
        setor           VARCHAR(200)  NOT NULL,
        sigla           VARCHAR(30)   NULL,
        coordenador_id  UUID          NULL,
        created_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
        updated_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
        deleted_at      TIMESTAMPTZ   NULL
      )
    `);
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query(`DROP TABLE IF EXISTS estrutura_organizacional`);
  }
}
