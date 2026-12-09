import { MigrationInterface, QueryRunner } from 'typeorm';
import * as bcrypt from 'bcrypt';

export class SeedMasterUser1737000000007 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    const senhaHash = await bcrypt.hash('Master@2025', 10);
    await queryRunner.query(`
      INSERT INTO users (id, tenant_id, nome, login, email, senha_hash, tipo, is_controller, is_active)
      SELECT gen_random_uuid(), NULL, 'Administrador Master', 'master', 'master@qualidata.com.br', '${senhaHash}', 'master', true, true
      WHERE NOT EXISTS (SELECT 1 FROM users WHERE login = 'master' AND tenant_id IS NULL);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DELETE FROM users WHERE login = 'master' AND tenant_id IS NULL;`);
  }
}
