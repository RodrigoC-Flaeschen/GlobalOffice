import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateTabelasItensTable1737000000011 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE tabelas_itens (
        id SERIAL PRIMARY KEY,
        tipo VARCHAR(80) NOT NULL,
        tenant_id UUID,
        descricao VARCHAR(300) NOT NULL,
        ativo BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        deleted_at TIMESTAMPTZ
      );
    `);

    await queryRunner.query(`CREATE INDEX idx_tabelas_itens_tipo ON tabelas_itens(tipo);`);
    await queryRunner.query(`CREATE INDEX idx_tabelas_itens_tenant ON tabelas_itens(tenant_id);`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS tabelas_itens;`);
  }
}
