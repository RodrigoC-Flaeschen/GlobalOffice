import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Etapa A do alinhamento com o sistema antigo (Administrativo, Financeiro e Cadastros).
 *
 *   acessos_usuarios        um registro a cada entrada no sistema (tela Controle de Acesso)
 *   advogados.oab_adicionais outras inscrições na OAB do mesmo advogado (ex.: "RJ123456, DF98765")
 *   pessoas.domicilio_exterior cliente ou fornecedor com domicílio no exterior
 *
 * Tabelas do banco de cada cliente: sem tenant_id e sem RLS.
 */
export class EtapaAAjustesAdmFin1737000000159 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS acessos_usuarios (
        id SERIAL PRIMARY KEY,
        user_id UUID NOT NULL,
        data_hora TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_acessos_usuarios_data ON acessos_usuarios (data_hora)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_acessos_usuarios_user ON acessos_usuarios (user_id, data_hora)`,
    );
    await queryRunner.query(
      `ALTER TABLE advogados ADD COLUMN IF NOT EXISTS oab_adicionais TEXT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE pessoas ADD COLUMN IF NOT EXISTS domicilio_exterior BOOLEAN NOT NULL DEFAULT FALSE`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE pessoas DROP COLUMN IF EXISTS domicilio_exterior`,
    );
    await queryRunner.query(
      `ALTER TABLE advogados DROP COLUMN IF EXISTS oab_adicionais`,
    );
    await queryRunner.query(`DROP TABLE IF EXISTS acessos_usuarios`);
  }
}
