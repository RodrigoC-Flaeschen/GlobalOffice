import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Etapa E: Painel do gestor em Administrativo > Controladoria. Só inclui o item no
 * Menu do Sistema salvo (banco central); os dados vêm das tabelas que já existem.
 */
const ITEM = JSON.stringify([
  {
    key: 'painel-gestor',
    label: 'Painel do Gestor',
    subgroup: 'Controladoria',
  },
]);

export class EtapaEPainelGestor1737000000164 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE sistema_configs
          SET valor = jsonb_set(valor, '{administrativo}', (valor->'administrativo') || $1::jsonb), updated_at = now()
        WHERE chave = 'menu-sistema' AND jsonb_typeof(valor->'administrativo') = 'array'
          AND NOT (valor->'administrativo') @> '[{"key":"painel-gestor"}]'`,
      [ITEM],
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE sistema_configs
          SET valor = jsonb_set(valor, '{administrativo}',
                COALESCE((SELECT jsonb_agg(i) FROM jsonb_array_elements(valor->'administrativo') i
                           WHERE i->>'key' <> 'painel-gestor'), '[]'::jsonb))
        WHERE chave = 'menu-sistema' AND jsonb_typeof(valor->'administrativo') = 'array'`,
    );
  }
}
