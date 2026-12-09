import { MigrationInterface, QueryRunner } from 'typeorm';
import {
  CATALOG_TABLES,
  GLOBAL_TABELA_TIPOS,
  listTenantTables,
} from '../tenant-tables';

/**
 * Isolamento por cliente (tenant) — torna tenant_id obrigatório.
 *
 * Situação anterior: quase todas as tabelas aceitavam tenant_id NULL, e NULL era usado
 * ao mesmo tempo para (a) dados da Qualidata, (b) clientes criados pelo fluxo
 * "Cadastro de Pessoas + Contrato" (usuários com pessoa_id e tenant_id NULL) e
 * (c) catálogos globais. Na prática esses clientes compartilhavam os mesmos dados.
 *
 * O que esta migration faz:
 *  1. Garante o tenant da Qualidata (CNPJ 26.481.887/0001-70).
 *  2. Cria tenants.pessoa_id e um tenant para cada cliente do Cadastro de Pessoas que
 *     tenha usuário com tenant_id NULL; move esses usuários para o novo tenant e copia
 *     os módulos do contrato (cliente_contratos) para tenant_modules.
 *  3. Demais registros com tenant_id NULL passam a pertencer à Qualidata.
 *     ATENÇÃO: dados que clientes desse fluxo gravaram com NULL não têm como ser
 *     separados (não há coluna que indique o dono) e também vão para a Qualidata.
 *  4. tenant_id NOT NULL + FK para tenants + índice, em todas as tabelas com tenant_id.
 *
 * Exceções (catálogos globais, continuam aceitando NULL, mas com FK):
 *  - eventos: feriados nacionais (tenant_id NULL) visíveis para todos os clientes
 *  - tabelas_itens: somente os tipos fiscais globais (CFOP, CST...), garantido por CHECK
 */

const MASTER_CNPJ = '26481887000170';

const q = (ident: string) => `"${ident.replace(/"/g, '""')}"`;

function formatDoc(digits: string): string {
  if (digits.length === 11)
    return digits.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
  if (digits.length === 14)
    return digits.replace(
      /(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/,
      '$1.$2.$3/$4-$5',
    );
  return digits;
}

export class EnforceTenantIsolation1737000000077 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // ── 1. Tenant da Qualidata ──────────────────────────────────────────────────
    let [master] = await queryRunner.query(
      `SELECT id FROM tenants WHERE regexp_replace(cnpj, '[^0-9]', '', 'g') = $1 ORDER BY deleted_at NULLS FIRST LIMIT 1`,
      [MASTER_CNPJ],
    );
    if (!master) {
      [master] = await queryRunner.query(
        `INSERT INTO tenants (nome, cnpj, status, max_usuarios) VALUES ('Qualidata Informática', $1, 'ativo', 999) RETURNING id`,
        [formatDoc(MASTER_CNPJ)],
      );
    }
    const masterId: string = master.id;

    // ── 2. Clientes do Cadastro de Pessoas viram tenants ────────────────────────
    await queryRunner.query(
      `ALTER TABLE tenants ADD COLUMN IF NOT EXISTS pessoa_id integer`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS uq_tenants_pessoa_id ON tenants (pessoa_id) WHERE pessoa_id IS NOT NULL`,
    );
    await queryRunner.query(`
      DO $$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_tenants_pessoa') THEN
          ALTER TABLE tenants ADD CONSTRAINT fk_tenants_pessoa FOREIGN KEY (pessoa_id) REFERENCES pessoas(id) ON DELETE SET NULL;
        END IF;
      END $$;
    `);

    const pessoasComUsuario: {
      pessoa_id: number;
      nome: string;
      razao_social: string | null;
      cpf_cnpj: string | null;
    }[] = await queryRunner.query(`
        SELECT DISTINCT p.id AS pessoa_id, p.nome, p.razao_social, p.cpf_cnpj
          FROM users u
          JOIN pessoas p ON p.id = u.pessoa_id
         WHERE u.tenant_id IS NULL AND u.pessoa_id IS NOT NULL
      `);

    for (const p of pessoasComUsuario) {
      const digits = (p.cpf_cnpj ?? '').replace(/\D/g, '');
      let tenantId: string | null = null;

      const [linked] = await queryRunner.query(
        `SELECT id FROM tenants WHERE pessoa_id = $1`,
        [p.pessoa_id],
      );
      if (linked) tenantId = linked.id;

      if (!tenantId && digits && digits !== MASTER_CNPJ) {
        const [byDoc] = await queryRunner.query(
          `SELECT id FROM tenants WHERE regexp_replace(cnpj, '[^0-9]', '', 'g') = $1 AND pessoa_id IS NULL LIMIT 1`,
          [digits],
        );
        if (byDoc) {
          tenantId = byDoc.id;
          await queryRunner.query(
            `UPDATE tenants SET pessoa_id = $1 WHERE id = $2`,
            [p.pessoa_id, tenantId],
          );
        }
      }

      if (!tenantId) {
        // Sem CPF/CNPJ válido o cliente não consegue logar mesmo; ainda assim recebe um
        // tenant próprio (com documento provisório) para não misturar dados.
        const doc =
          digits && digits !== MASTER_CNPJ
            ? formatDoc(digits)
            : `PESSOA-${p.pessoa_id}`;
        const [created] = await queryRunner.query(
          `INSERT INTO tenants (nome, cnpj, status, pessoa_id) VALUES ($1, $2, 'ativo', $3) RETURNING id`,
          [
            (p.razao_social || p.nome || doc).slice(0, 200),
            doc.slice(0, 18),
            p.pessoa_id,
          ],
        );
        tenantId = created.id;
      }

      await queryRunner.query(
        `UPDATE users SET tenant_id = $1 WHERE tenant_id IS NULL AND pessoa_id = $2`,
        [tenantId, p.pessoa_id],
      );
    }

    // Módulos contratados → tenant_modules (fonte única para guard, menu e login)
    await queryRunner.query(`
      INSERT INTO tenant_modules (tenant_id, module_code, is_active)
      SELECT t.id, m.code::module_code, m.active
        FROM cliente_contratos c
        JOIN tenants t ON t.pessoa_id = c.pessoa_id
        CROSS JOIN LATERAL (VALUES
          ('administrativo', c.mod_administrativo),
          ('financeiro',     c.mod_financeiro),
          ('juridico',       c.mod_juridico),
          ('whatsapp',       c.mod_whatsapp)
        ) AS m(code, active)
      ON CONFLICT (tenant_id, module_code) DO UPDATE SET is_active = EXCLUDED.is_active
    `);

    // ── 3. Usuários restantes sem tenant (antigo master sem CNPJ) → Qualidata ───
    // Se o login já existir na Qualidata, o registro antigo é desativado (soft delete)
    // em vez de violar o índice único (tenant_id, login).
    await queryRunner.query(
      `UPDATE users u SET deleted_at = COALESCE(u.deleted_at, now())
        WHERE u.tenant_id IS NULL
          AND EXISTS (SELECT 1 FROM users o WHERE o.tenant_id = $1 AND lower(o.login) = lower(u.login) AND o.deleted_at IS NULL)`,
      [masterId],
    );
    await queryRunner.query(
      `UPDATE users SET tenant_id = $1 WHERE tenant_id IS NULL`,
      [masterId],
    );

    // ── 4. Demais registros sem tenant → Qualidata; NOT NULL + FK + índice ─────
    const tables = await listTenantTables(queryRunner);
    for (const table of tables) {
      if (table === 'eventos') continue; // NULL = feriado nacional (catálogo global)
      if (table === 'tabelas_itens') {
        await queryRunner.query(
          `UPDATE tabelas_itens SET tenant_id = $1 WHERE tenant_id IS NULL AND NOT (tipo = ANY($2::text[]))`,
          [masterId, GLOBAL_TABELA_TIPOS],
        );
      } else {
        await queryRunner.query(
          `UPDATE ${q(table)} SET tenant_id = $1 WHERE tenant_id IS NULL`,
          [masterId],
        );
        await queryRunner.query(
          `ALTER TABLE ${q(table)} ALTER COLUMN tenant_id SET NOT NULL`,
        );
      }

      const [hasFk] = await queryRunner.query(
        `SELECT 1
           FROM pg_constraint c
           JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
          WHERE c.contype = 'f' AND c.conrelid = $1::regclass
            AND c.confrelid = 'tenants'::regclass AND a.attname = 'tenant_id'`,
        [table],
      );
      if (!hasFk) {
        await queryRunner.query(
          `ALTER TABLE ${q(table)} ADD CONSTRAINT ${q(`fk_${table}_tenant`)} FOREIGN KEY (tenant_id) REFERENCES tenants(id)`,
        );
      }
      // Índice só se ainda não houver nenhum começando por tenant_id.
      const [hasIndex] = await queryRunner.query(
        `SELECT 1
           FROM pg_index i
           JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = i.indkey[0]
          WHERE i.indrelid = $1::regclass AND a.attname = 'tenant_id'`,
        [table],
      );
      if (!hasIndex) {
        await queryRunner.query(
          `CREATE INDEX ${q(`idx_${table}_tenant_id`)} ON ${q(table)} (tenant_id)`,
        );
      }
    }

    await queryRunner.query(`
      ALTER TABLE tabelas_itens DROP CONSTRAINT IF EXISTS ck_tabelas_itens_tenant_global;
      ALTER TABLE tabelas_itens ADD CONSTRAINT ck_tabelas_itens_tenant_global
        CHECK (tenant_id IS NOT NULL OR tipo IN (${GLOBAL_TABELA_TIPOS.map((t) => `'${t}'`).join(', ')}));
    `);

    // Índice de login: antes havia um índice só para usuários sem tenant.
    await queryRunner.query(`DROP INDEX IF EXISTS idx_users_master_login`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Volta a aceitar NULL (não desfaz a atribuição de tenant aos registros).
    const tables = await listTenantTables(queryRunner);
    for (const table of tables) {
      if (CATALOG_TABLES.includes(table)) continue;
      if (['tenant_modules', 'tenant_features', 'empresas'].includes(table))
        continue; // já eram NOT NULL
      await queryRunner.query(
        `ALTER TABLE ${q(table)} ALTER COLUMN tenant_id DROP NOT NULL`,
      );
      await queryRunner.query(
        `ALTER TABLE ${q(table)} DROP CONSTRAINT IF EXISTS ${q(`fk_${table}_tenant`)}`,
      );
    }
    await queryRunner.query(
      `ALTER TABLE tabelas_itens DROP CONSTRAINT IF EXISTS ck_tabelas_itens_tenant_global`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS idx_users_master_login ON users (login) WHERE deleted_at IS NULL AND tenant_id IS NULL`,
    );
  }
}
