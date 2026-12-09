import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddFieldsToAdvogados1737000000059 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE advogados
        ADD COLUMN IF NOT EXISTS cpf VARCHAR(20) NULL,
        ADD COLUMN IF NOT EXISTS rg VARCHAR(30) NULL,
        ADD COLUMN IF NOT EXISTS sigla VARCHAR(50) NULL,
        ADD COLUMN IF NOT EXISTS receber_email_notif BOOLEAN NOT NULL DEFAULT FALSE,
        ADD COLUMN IF NOT EXISTS tipo_notif VARCHAR(20) NULL,
        ADD COLUMN IF NOT EXISTS email_notif VARCHAR(200) NULL,
        ADD COLUMN IF NOT EXISTS pess_cep VARCHAR(10) NULL,
        ADD COLUMN IF NOT EXISTS pess_endereco VARCHAR(300) NULL,
        ADD COLUMN IF NOT EXISTS pess_numero VARCHAR(20) NULL,
        ADD COLUMN IF NOT EXISTS pess_bairro VARCHAR(200) NULL,
        ADD COLUMN IF NOT EXISTS pess_cidade VARCHAR(200) NULL,
        ADD COLUMN IF NOT EXISTS pess_uf VARCHAR(2) NULL,
        ADD COLUMN IF NOT EXISTS pess_referencia VARCHAR(300) NULL,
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
        ADD COLUMN IF NOT EXISTS area VARCHAR(200) NULL,
        ADD COLUMN IF NOT EXISTS classificacao VARCHAR(200) NULL,
        ADD COLUMN IF NOT EXISTS especialidades TEXT NULL,
        ADD COLUMN IF NOT EXISTS usuarios_vinculados TEXT NULL,
        ADD COLUMN IF NOT EXISTS valor_hora DECIMAL(12,2) NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE advogados
        DROP COLUMN IF EXISTS cpf,
        DROP COLUMN IF EXISTS rg,
        DROP COLUMN IF EXISTS sigla,
        DROP COLUMN IF EXISTS receber_email_notif,
        DROP COLUMN IF EXISTS tipo_notif,
        DROP COLUMN IF EXISTS email_notif,
        DROP COLUMN IF EXISTS pess_cep,
        DROP COLUMN IF EXISTS pess_endereco,
        DROP COLUMN IF EXISTS pess_numero,
        DROP COLUMN IF EXISTS pess_bairro,
        DROP COLUMN IF EXISTS pess_cidade,
        DROP COLUMN IF EXISTS pess_uf,
        DROP COLUMN IF EXISTS pess_referencia,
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
        DROP COLUMN IF EXISTS area,
        DROP COLUMN IF EXISTS classificacao,
        DROP COLUMN IF EXISTS especialidades,
        DROP COLUMN IF EXISTS usuarios_vinculados,
        DROP COLUMN IF EXISTS valor_hora
    `);
  }
}
