import { MigrationInterface, QueryRunner } from 'typeorm';

/*
 * Adiciona o campo de logo do cliente na proposta — armazenado como
 * imagem em base64 (mesmo padrão usado em Empresas > logomarca),
 * usado no cabeçalho do PDF gerado pela tela de Propostas.
 */
export class AddLogoToFinPropostas1737000000098 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE fin_propostas ADD COLUMN IF NOT EXISTS logo TEXT NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE fin_propostas DROP COLUMN IF EXISTS logo`);
  }
}
