import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * O usuário "gerente" criado para cada cliente (tenant) na seed original
 * (SeedTenantsAndUsers1737000000075) não tinha `is_controller = true` nem
 * um perfil de permissões vinculado. Sem nenhum dos dois, o MenuService
 * nega a visualização de todos os itens do menu (exceto "Início"), pois
 * `passesFeatureAndPermission` só libera um item quando o usuário é
 * controller OU tem uma permissão explícita de "visualizar" — e não havia
 * nenhuma linha na tabela `permissions`.
 *
 * O login "gerente" representa o administrador daquele cliente, então ele
 * deve enxergar tudo que foi contratado — equivalente a `is_controller = true`.
 */
export class SetTenantGerentesAsControllers1737000000082 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      UPDATE users
      SET is_controller = true
      WHERE login = 'gerente' AND tenant_id IS NOT NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      UPDATE users
      SET is_controller = false
      WHERE login = 'gerente' AND tenant_id IS NOT NULL
    `);
  }
}
