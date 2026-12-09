import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreatePessoaGruposTable1737000000012 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE pessoa_grupos (
        id SERIAL PRIMARY KEY,
        pessoa_id INTEGER NOT NULL REFERENCES pessoas(id) ON DELETE CASCADE,
        grupo_id INTEGER NOT NULL REFERENCES tabelas_itens(id) ON DELETE CASCADE,
        tenant_id UUID,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW(),
        CONSTRAINT uq_pessoa_grupo UNIQUE (pessoa_id, grupo_id)
      );
      CREATE INDEX idx_pessoa_grupos_pessoa ON pessoa_grupos(pessoa_id);
      CREATE INDEX idx_pessoa_grupos_grupo ON pessoa_grupos(grupo_id);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS pessoa_grupos;`);
  }
}
