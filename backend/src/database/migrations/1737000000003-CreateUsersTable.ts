import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateUsersTable1737000000003 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TYPE user_type AS ENUM ('master', 'admin', 'operacional');
      CREATE TYPE user_gender AS ENUM ('M', 'F');
    `);

    await queryRunner.query(`
      CREATE TABLE users (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id UUID REFERENCES tenants(id),
        nome VARCHAR(150) NOT NULL,
        login VARCHAR(150) NOT NULL,
        email VARCHAR(150),
        cpf VARCHAR(14),
        senha_hash VARCHAR(255) NOT NULL,
        tipo user_type NOT NULL DEFAULT 'operacional',
        perfil_id INT REFERENCES profiles(id),
        is_controller BOOLEAN NOT NULL DEFAULT false,
        is_active BOOLEAN NOT NULL DEFAULT true,
        data_expiracao DATE,
        horario_acesso JSONB,
        gender user_gender,
        photo_url VARCHAR(500),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        deleted_at TIMESTAMPTZ
      );
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX idx_users_login_tenant ON users(tenant_id, login)
      WHERE deleted_at IS NULL AND tenant_id IS NOT NULL;
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX idx_users_master_login ON users(login)
      WHERE deleted_at IS NULL AND tenant_id IS NULL;
    `);
    await queryRunner.query(`CREATE INDEX idx_users_tenant_id ON users(tenant_id);`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS users;`);
    await queryRunner.query(`DROP TYPE IF EXISTS user_type;`);
    await queryRunner.query(`DROP TYPE IF EXISTS user_gender;`);
  }
}
