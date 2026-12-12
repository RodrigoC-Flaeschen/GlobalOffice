import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * 1) users.trocar_senha: o usuário precisa trocar a senha no próximo acesso
 *    (ex.: gerente de cliente novo, que nasce com a senha inicial 123456).
 *
 * 2) Tokens de sessão (refresh), de 2FA e de troca de senha passam a ser guardados só
 *    como "impressão digital" (SHA-256), nunca o valor em si. Os tokens antigos, que
 *    estavam guardados em texto puro, são apagados: quem estava logado entra de novo.
 *
 * 3) smtp_configs.ignorar_certificado: o envio de e-mail passa a conferir o certificado
 *    do servidor; esta opção desliga a conferência só para quem precisar.
 */
export class SenhaProvisoriaETokensProtegidos1737000000137 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE users ADD COLUMN IF NOT EXISTS trocar_senha boolean NOT NULL DEFAULT false;
      ALTER TABLE smtp_configs ADD COLUMN IF NOT EXISTS ignorar_certificado boolean NOT NULL DEFAULT false;

      DELETE FROM refresh_tokens;
      DELETE FROM password_reset_tokens;
      DELETE FROM two_fa_otp;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      -- Impressões digitais não voltam a ser tokens: todos entram de novo.
      DELETE FROM refresh_tokens;
      DELETE FROM password_reset_tokens;
      DELETE FROM two_fa_otp;
      ALTER TABLE users DROP COLUMN IF EXISTS trocar_senha;
      ALTER TABLE smtp_configs DROP COLUMN IF EXISTS ignorar_certificado;
    `);
  }
}
