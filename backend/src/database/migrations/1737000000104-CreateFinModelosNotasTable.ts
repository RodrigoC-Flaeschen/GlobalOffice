import { MigrationInterface, QueryRunner } from 'typeorm';

/*
 * fin_modelos_notas — modelos de nota fiscal (NF-e / NFS-e / Recibo)
 * cadastrados em Configurações / Integrações → Modelos de Notas.
 * Usado, por exemplo, para vincular a receita ao modelo de nota que
 * será emitido.
 */
export class CreateFinModelosNotasTable1737000000104 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS fin_modelos_notas (
        id            SERIAL PRIMARY KEY,
        tenant_id     UUID NULL,
        nome          VARCHAR(200) NOT NULL,
        tipo          VARCHAR(20) NOT NULL DEFAULT 'NF-e',
        conteudo      TEXT NULL,
        padrao        BOOLEAN NOT NULL DEFAULT FALSE,
        deleted_at    TIMESTAMPTZ NULL,
        created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_fin_modelos_notas_tenant ON fin_modelos_notas(tenant_id);`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS fin_modelos_notas`);
  }
}
