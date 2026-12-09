import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddFieldsToAdvogadosContrarios1737000000060 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE advogados_contrarios
        ADD COLUMN IF NOT EXISTS cpf VARCHAR(20) NULL,
        ADD COLUMN IF NOT EXISTS rg VARCHAR(30) NULL,
        ADD COLUMN IF NOT EXISTS pess_cep VARCHAR(10) NULL,
        ADD COLUMN IF NOT EXISTS pess_endereco VARCHAR(300) NULL,
        ADD COLUMN IF NOT EXISTS pess_numero VARCHAR(20) NULL,
        ADD COLUMN IF NOT EXISTS pess_bairro VARCHAR(200) NULL,
        ADD COLUMN IF NOT EXISTS pess_cidade VARCHAR(200) NULL,
        ADD COLUMN IF NOT EXISTS pess_uf VARCHAR(2) NULL,
        ADD COLUMN IF NOT EXISTS pess_email VARCHAR(200) NULL,
        ADD COLUMN IF NOT EXISTS pess_telefone VARCHAR(30) NULL,
        ADD COLUMN IF NOT EXISTS pess_celular VARCHAR(30) NULL,
        ADD COLUMN IF NOT EXISTS pess_data_nascimento DATE NULL,
        ADD COLUMN IF NOT EXISTS comm_escritorio VARCHAR(300) NULL,
        ADD COLUMN IF NOT EXISTS comm_cnpj VARCHAR(20) NULL,
        ADD COLUMN IF NOT EXISTS comm_cep VARCHAR(10) NULL,
        ADD COLUMN IF NOT EXISTS comm_endereco VARCHAR(300) NULL,
        ADD COLUMN IF NOT EXISTS comm_numero VARCHAR(20) NULL,
        ADD COLUMN IF NOT EXISTS comm_bairro VARCHAR(200) NULL,
        ADD COLUMN IF NOT EXISTS comm_cidade VARCHAR(200) NULL,
        ADD COLUMN IF NOT EXISTS comm_uf VARCHAR(2) NULL,
        ADD COLUMN IF NOT EXISTS comm_email VARCHAR(200) NULL,
        ADD COLUMN IF NOT EXISTS comm_telefone VARCHAR(30) NULL,
        ADD COLUMN IF NOT EXISTS comm_celular VARCHAR(30) NULL,
        ADD COLUMN IF NOT EXISTS especialidade VARCHAR(200) NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE advogados_contrarios
        DROP COLUMN IF EXISTS cpf,
        DROP COLUMN IF EXISTS rg,
        DROP COLUMN IF EXISTS pess_cep,
        DROP COLUMN IF EXISTS pess_endereco,
        DROP COLUMN IF EXISTS pess_numero,
        DROP COLUMN IF EXISTS pess_bairro,
        DROP COLUMN IF EXISTS pess_cidade,
        DROP COLUMN IF EXISTS pess_uf,
        DROP COLUMN IF EXISTS pess_email,
        DROP COLUMN IF EXISTS pess_telefone,
        DROP COLUMN IF EXISTS pess_celular,
        DROP COLUMN IF EXISTS pess_data_nascimento,
        DROP COLUMN IF EXISTS comm_escritorio,
        DROP COLUMN IF EXISTS comm_cnpj,
        DROP COLUMN IF EXISTS comm_cep,
        DROP COLUMN IF EXISTS comm_endereco,
        DROP COLUMN IF EXISTS comm_numero,
        DROP COLUMN IF EXISTS comm_bairro,
        DROP COLUMN IF EXISTS comm_cidade,
        DROP COLUMN IF EXISTS comm_uf,
        DROP COLUMN IF EXISTS comm_email,
        DROP COLUMN IF EXISTS comm_telefone,
        DROP COLUMN IF EXISTS comm_celular,
        DROP COLUMN IF EXISTS especialidade
    `);
  }
}
