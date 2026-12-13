import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Varredura de segurança (PR 20):
 *
 * 1) two_fa_otp.code passa a guardar a "impressão digital" do código 2FA (64 caracteres),
 *    não mais o código de 6 números. Códigos pendentes são apagados (quem estava no meio
 *    do login recebe outro código).
 * 2) Senha do SMTP e chaves de IA/WhatsApp passam a ser guardadas criptografadas
 *    (ver src/common/security/secret-box.ts): a coluna da senha do SMTP vira text, porque
 *    o valor criptografado é maior. Os valores atuais continuam legíveis e são
 *    criptografados na próxima vez que forem salvos.
 */
export class SegredosProtegidosE2FAComHash1737000000138 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DELETE FROM two_fa_otp;
      ALTER TABLE two_fa_otp ALTER COLUMN code TYPE varchar(64);
      ALTER TABLE smtp_configs ALTER COLUMN senha TYPE text;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DELETE FROM two_fa_otp;
      ALTER TABLE two_fa_otp ALTER COLUMN code TYPE varchar(6);
      -- Volta ao tamanho antigo (as senhas já criptografadas continuam cabendo).
      ALTER TABLE smtp_configs ALTER COLUMN senha TYPE varchar(500);
    `);
  }
}
