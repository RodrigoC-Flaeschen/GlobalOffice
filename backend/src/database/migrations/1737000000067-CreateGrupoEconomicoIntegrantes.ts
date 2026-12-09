import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateGrupoEconomicoIntegrantes1737000000067 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS grupo_economico_integrantes (
        id SERIAL PRIMARY KEY,
        tenant_id UUID NULL,
        grupo_economico_id INT NOT NULL,
        grupo_economico_nome VARCHAR(300) NULL,
        empresa_id INT NOT NULL,
        empresa_nome VARCHAR(300) NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS grupo_economico_integrantes`);
  }
}
