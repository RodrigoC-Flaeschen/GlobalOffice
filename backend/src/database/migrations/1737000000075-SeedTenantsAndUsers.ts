import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Seed: tenants e usuários cadastrados no ambiente de produção.
 * Inclui todos os clientes ativos e seus respectivos usuários.
 */
export class SeedTenantsAndUsers1737000000075 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // ─── Tenants ───────────────────────────────────────────────────────────────

    await queryRunner.query(`
      INSERT INTO tenants (id, nome, cnpj, status, plano, max_usuarios, chave, autenticacao_2fa, created_at, updated_at)
      VALUES
        (
          'd95450ea-1d7e-4117-813a-8dd9024b68a7',
          'Qualidata Informática',
          '26.481.887/0001-70',
          'ativo',
          NULL,
          999,
          '6',
          false,
          '2026-07-19T04:00:16.583Z',
          '2026-07-23T02:24:25.561Z'
        ),
        (
          '3841859b-283e-4a21-8f72-892e1ea89de2',
          'Rodrigo Castro Flaeschen',
          '003.134.461-56',
          'ativo',
          NULL,
          10,
          '2',
          false,
          '2026-07-19T03:47:32.634Z',
          '2026-07-19T03:47:32.634Z'
        ),
        (
          '3cf38e78-219e-4491-b74d-3e3df80a279a',
          'QD Tecnologia',
          '09.324.545/0001-28',
          'ativo',
          NULL,
          10,
          '3',
          false,
          '2026-07-19T03:47:53.518Z',
          '2026-07-19T03:47:53.518Z'
        ),
        (
          '3d9c78cc-3095-4965-9f9d-eaf9a35a012a',
          'Eduardo Flaeschen',
          '468.013.407-00',
          'ativo',
          NULL,
          10,
          '4',
          false,
          '2026-07-19T03:49:02.952Z',
          '2026-07-19T03:49:02.952Z'
        ),
        (
          '9ec2328e-236b-4b16-b028-bb355b87a651',
          'Gustavo Castro Flaeschen',
          '998.295.171-87',
          'ativo',
          NULL,
          10,
          '5',
          false,
          '2026-07-19T03:49:29.360Z',
          '2026-07-19T03:49:29.360Z'
        )
      ON CONFLICT (id) DO NOTHING;
    `);

    // ─── Usuários ──────────────────────────────────────────────────────────────
    // senha_hash: hashes bcrypt extraídos do ambiente de origem.
    // Para redefinir senhas, usar a funcionalidade "Esqueci minha senha" no sistema.

    await queryRunner.query(`
      INSERT INTO users (
        id, tenant_id, nome, login, email, cpf,
        senha_hash, tipo, is_active, chave, created_at, updated_at
      )
      VALUES
        (
          '84df3fd0-4af4-4968-9486-e471fcd97eb1',
          'd95450ea-1d7e-4117-813a-8dd9024b68a7',
          'Administrador Master',
          'master',
          'master@qualidata.com.br',
          NULL,
          '$2b$10$rrg0ussgBdaBBsbpO.WPzeeZAOrx7za/UWTa8ekfFD38CJEPxcOa2',
          'gerente',
          true,
          '1',
          '2026-07-18T16:12:16.101Z',
          '2026-07-18T16:12:16.101Z'
        ),
        (
          'bc9d485e-3a00-49a0-8afd-c11778ce79ac',
          'd95450ea-1d7e-4117-813a-8dd9024b68a7',
          'Admin',
          'admin',
          NULL,
          NULL,
          '$2b$10$rrg0ussgBdaBBsbpO.WPzeeZAOrx7za/UWTa8ekfFD38CJEPxcOa2',
          'gerente',
          true,
          '13',
          '2026-07-22T03:29:15.634Z',
          '2026-07-22T03:29:15.634Z'
        ),
        (
          '99080b03-1507-4767-bf0b-324fc92f9f9b',
          '3841859b-283e-4a21-8f72-892e1ea89de2',
          'Gerente',
          'gerente',
          'rodrigo@qualidatainformatica.com.br',
          NULL,
          '$2b$10$6LU7Tym75pgLW1ilWXtqPeu90vbijoZDtGjKAgDMcA/h0aU5yyynm',
          'gerente',
          true,
          '4',
          '2026-07-19T04:31:13.494Z',
          '2026-07-19T04:31:13.494Z'
        ),
        (
          'edd51fca-bdd7-4877-99b8-b1cf10fdb1d7',
          '3841859b-283e-4a21-8f72-892e1ea89de2',
          'Teste Usuario',
          'teste',
          NULL,
          NULL,
          '$2b$10$l3/rmwgrF5TIuQNlfR2d9..E5Sw/XsRiFnz55wwdA8zBAYYs7I1cG',
          'operador',
          true,
          '17',
          '2026-07-29T17:17:39.235Z',
          '2026-07-29T17:17:39.235Z'
        ),
        (
          '569f37c0-869b-4ec1-8284-d3457c638f44',
          '3d9c78cc-3095-4965-9f9d-eaf9a35a012a',
          'Gerente',
          'gerente',
          NULL,
          NULL,
          '$2b$10$BUowyrgjcgo3WoabXJ.REeYKKSRzyTl4SjFN0LWrGceopf7Z/V/5G',
          'gerente',
          true,
          '14',
          '2026-07-23T15:43:14.185Z',
          '2026-07-23T15:43:14.185Z'
        ),
        (
          '731bdd9f-2921-4ef7-90bc-da2866bbaf6f',
          '9ec2328e-236b-4b16-b028-bb355b87a651',
          'Gerente',
          'gerente',
          NULL,
          NULL,
          '$2b$10$RFKeoZetRgETS.7roOe6U.Rwxc8JY40y20w1MSC2fg8ahixJJ3qJe',
          'gerente',
          true,
          '15',
          '2026-07-23T15:43:19.952Z',
          '2026-07-23T15:43:19.952Z'
        ),
        (
          'b5eaadcc-b6ab-476f-9e91-e0b66da27f65',
          '3cf38e78-219e-4491-b74d-3e3df80a279a',
          'Gerente',
          'gerente',
          NULL,
          NULL,
          '$2b$10$RFKeoZetRgETS.7roOe6U.Rwxc8JY40y20w1MSC2fg8ahixJJ3qJe',
          'gerente',
          true,
          '16',
          '2026-07-23T15:43:26.814Z',
          '2026-07-23T15:43:26.814Z'
        )
      ON CONFLICT (id) DO NOTHING;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DELETE FROM users WHERE id IN (
        '84df3fd0-4af4-4968-9486-e471fcd97eb1',
        'bc9d485e-3a00-49a0-8afd-c11778ce79ac',
        '99080b03-1507-4767-bf0b-324fc92f9f9b',
        'edd51fca-bdd7-4877-99b8-b1cf10fdb1d7',
        '569f37c0-869b-4ec1-8284-d3457c638f44',
        '731bdd9f-2921-4ef7-90bc-da2866bbaf6f',
        'b5eaadcc-b6ab-476f-9e91-e0b66da27f65'
      );
    `);

    await queryRunner.query(`
      DELETE FROM tenants WHERE id IN (
        'd95450ea-1d7e-4117-813a-8dd9024b68a7',
        '3841859b-283e-4a21-8f72-892e1ea89de2',
        '3cf38e78-219e-4491-b74d-3e3df80a279a',
        '3d9c78cc-3095-4965-9f9d-eaf9a35a012a',
        '9ec2328e-236b-4b16-b028-bb355b87a651'
      );
    `);
  }
}
