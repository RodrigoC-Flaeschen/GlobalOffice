import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateClienteContratosTable1737000000015 implements MigrationInterface {
  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`
      CREATE TABLE IF NOT EXISTS cliente_contratos (
        id SERIAL PRIMARY KEY,
        pessoa_id INTEGER NOT NULL UNIQUE REFERENCES pessoas(id) ON DELETE CASCADE,
        tenant_id UUID,
        status_contrato VARCHAR(20) NOT NULL DEFAULT 'ativo',
        dias_trial INTEGER,
        trial_inicio TIMESTAMPTZ,
        mod_administrativo BOOLEAN NOT NULL DEFAULT FALSE,
        mod_financeiro BOOLEAN NOT NULL DEFAULT FALSE,
        mod_juridico BOOLEAN NOT NULL DEFAULT FALSE,
        processos_juridico INTEGER,
        mod_djen BOOLEAN NOT NULL DEFAULT FALSE,
        mod_whatsapp BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS modulos_exclusivos (
        id SERIAL PRIMARY KEY,
        tenant_id UUID,
        nome VARCHAR(255) NOT NULL,
        descricao TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS cliente_modulos_exclusivos (
        id SERIAL PRIMARY KEY,
        pessoa_id INTEGER NOT NULL REFERENCES pessoas(id) ON DELETE CASCADE,
        modulo_exclusivo_id INTEGER NOT NULL REFERENCES modulos_exclusivos(id) ON DELETE CASCADE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE(pessoa_id, modulo_exclusivo_id)
      );

      CREATE INDEX IF NOT EXISTS idx_cliente_contratos_pessoa ON cliente_contratos(pessoa_id);
      CREATE INDEX IF NOT EXISTS idx_cliente_modulos_pessoa ON cliente_modulos_exclusivos(pessoa_id);
    `);
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query(`
      DROP TABLE IF EXISTS cliente_modulos_exclusivos;
      DROP TABLE IF EXISTS modulos_exclusivos;
      DROP TABLE IF EXISTS cliente_contratos;
    `);
  }
}
