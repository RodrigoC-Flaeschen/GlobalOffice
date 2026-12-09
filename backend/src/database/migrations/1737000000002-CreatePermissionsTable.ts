import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreatePermissionsTable1737000000002 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE permissions (
        id SERIAL PRIMARY KEY,
        profile_id INT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        module_code VARCHAR(60) NOT NULL,
        can_view BOOLEAN NOT NULL DEFAULT false,
        can_create BOOLEAN NOT NULL DEFAULT false,
        can_edit BOOLEAN NOT NULL DEFAULT false,
        can_delete BOOLEAN NOT NULL DEFAULT false,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE(profile_id, module_code)
      );
    `);

    await queryRunner.query(`CREATE INDEX idx_permissions_profile_id ON permissions(profile_id);`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS permissions;`);
  }
}
