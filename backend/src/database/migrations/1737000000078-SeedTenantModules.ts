import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Seed: módulos contratados por cada cliente.
 * Os módulos definem quais seções do menu cada cliente vê ao acessar o sistema.
 *
 * Qualidata (Master) usa um menu fixo próprio — não precisa de módulos aqui.
 *
 * Clientes e seus módulos contratados:
 *   Rodrigo Castro Flaeschen  (003.134.461-56): Jurídico, Financeiro, Administrativo, WhatsApp
 *   QD Tecnologia             (09.324.545/0001-28): Financeiro, WhatsApp
 *   Eduardo Flaeschen         (468.013.407-00): Jurídico, WhatsApp
 *   Gustavo Castro Flaeschen  (998.295.171-87): Administrativo, WhatsApp
 */
export class SeedTenantModules1737000000078 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      INSERT INTO tenant_modules (tenant_id, module_code, is_active, config)
      VALUES
        -- Rodrigo Castro Flaeschen (003.134.461-56)
        ('3841859b-283e-4a21-8f72-892e1ea89de2', 'juridico',       true, '{"maxProcessos": 98}'),
        ('3841859b-283e-4a21-8f72-892e1ea89de2', 'financeiro',     true, NULL),
        ('3841859b-283e-4a21-8f72-892e1ea89de2', 'administrativo', true, NULL),
        ('3841859b-283e-4a21-8f72-892e1ea89de2', 'whatsapp',       true, NULL),

        -- QD Tecnologia (09.324.545/0001-28)
        ('3cf38e78-219e-4491-b74d-3e3df80a279a', 'financeiro',     true, NULL),
        ('3cf38e78-219e-4491-b74d-3e3df80a279a', 'whatsapp',       true, NULL),

        -- Eduardo Flaeschen (468.013.407-00)
        ('3d9c78cc-3095-4965-9f9d-eaf9a35a012a', 'juridico',       true, '{"maxProcessos": 100}'),
        ('3d9c78cc-3095-4965-9f9d-eaf9a35a012a', 'whatsapp',       true, NULL),

        -- Gustavo Castro Flaeschen (998.295.171-87)
        ('9ec2328e-236b-4b16-b028-bb355b87a651', 'administrativo', true, NULL),
        ('9ec2328e-236b-4b16-b028-bb355b87a651', 'whatsapp',       true, NULL)

      ON CONFLICT (tenant_id, module_code) DO NOTHING;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DELETE FROM tenant_modules WHERE tenant_id IN (
        '3841859b-283e-4a21-8f72-892e1ea89de2',
        '3cf38e78-219e-4491-b74d-3e3df80a279a',
        '3d9c78cc-3095-4965-9f9d-eaf9a35a012a',
        '9ec2328e-236b-4b16-b028-bb355b87a651'
      );
    `);
  }
}
