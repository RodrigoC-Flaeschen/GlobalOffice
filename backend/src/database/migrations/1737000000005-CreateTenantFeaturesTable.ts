import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateTenantFeaturesTable1737000000005 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE tenant_features (
        id SERIAL PRIMARY KEY,
        tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
        module_code module_code NOT NULL,
        feature_key VARCHAR(80) NOT NULL,
        is_active BOOLEAN NOT NULL DEFAULT false,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE(tenant_id, module_code, feature_key)
      );
    `);

    await queryRunner.query(`CREATE INDEX idx_tenant_features_tenant_id ON tenant_features(tenant_id);`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS tenant_features;`);
  }
}
