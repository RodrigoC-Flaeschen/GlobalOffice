import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateProfilesTable1737000000001 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE profiles (
        id SERIAL PRIMARY KEY,
        tenant_id UUID REFERENCES tenants(id),
        nome VARCHAR(100) NOT NULL,
        descricao TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        deleted_at TIMESTAMPTZ
      );
    `);

    await queryRunner.query(`CREATE INDEX idx_profiles_tenant_id ON profiles(tenant_id);`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS profiles;`);
  }
}
