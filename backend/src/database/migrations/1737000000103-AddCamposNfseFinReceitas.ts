import { MigrationInterface, QueryRunner } from 'typeorm';

/*
 * Campos de emissão de nota fiscal (NFSe) na receita, espelhando os
 * já usados em fin_boletos: número da nota, RPS, modelo (vínculo com
 * fin_config_boletos), ambiente (homologação/produção) e situação da
 * emissão.
 */
export class AddCamposNfseFinReceitas1737000000103 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE fin_receitas
        ADD COLUMN IF NOT EXISTS nota VARCHAR(50) NULL,
        ADD COLUMN IF NOT EXISTS rps VARCHAR(50) NULL,
        ADD COLUMN IF NOT EXISTS modelo_id INT NULL,
        ADD COLUMN IF NOT EXISTS homologacao BOOLEAN NOT NULL DEFAULT FALSE,
        ADD COLUMN IF NOT EXISTS situacao VARCHAR(30) NOT NULL DEFAULT 'Pendente'
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE fin_receitas
        DROP COLUMN IF EXISTS nota,
        DROP COLUMN IF EXISTS rps,
        DROP COLUMN IF EXISTS modelo_id,
        DROP COLUMN IF EXISTS homologacao,
        DROP COLUMN IF EXISTS situacao
    `);
  }
}
