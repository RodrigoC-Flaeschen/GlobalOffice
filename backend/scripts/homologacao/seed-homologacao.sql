-- ============================================================================
-- Dados de teste do ambiente de HOMOLOGAÇÃO / DESENVOLVIMENTO
-- ============================================================================
-- Cria clientes (tenants) fictícios, com combinações diferentes de módulos,
-- usuários com senha conhecida e alguns lançamentos de exemplo.
-- Idempotente: pode rodar quantas vezes quiser (ON CONFLICT DO NOTHING).
-- NUNCA rodar em produção.
--
-- Senha de todos os usuários abaixo: Teste@123
-- ============================================================================

BEGIN;

-- ─── Clientes fictícios ────────────────────────────────────────────────────
INSERT INTO tenants (id, nome, cnpj, status, max_usuarios) VALUES
  ('00000000-0000-4000-a000-000000000001', 'Escritório Demo Completo',  '11.222.333/0001-81', 'ativo', 50),
  ('00000000-0000-4000-a000-000000000002', 'Empresa Demo Financeiro',   '22.333.444/0001-90', 'ativo', 50),
  ('00000000-0000-4000-a000-000000000003', 'Advocacia Demo Jurídico',   '33.444.555/0001-09', 'ativo', 50),
  ('00000000-0000-4000-a000-000000000004', 'Cliente Demo Suspenso',     '44.555.666/0001-27', 'suspenso', 50)
ON CONFLICT (id) DO NOTHING;

-- ─── Módulos contratados ───────────────────────────────────────────────────
INSERT INTO tenant_modules (tenant_id, module_code, is_active) VALUES
  ('00000000-0000-4000-a000-000000000001', 'cadastros', true),
  ('00000000-0000-4000-a000-000000000001', 'tabelas', true),
  ('00000000-0000-4000-a000-000000000001', 'administrativo', true),
  ('00000000-0000-4000-a000-000000000001', 'financeiro', true),
  ('00000000-0000-4000-a000-000000000001', 'juridico', true),
  ('00000000-0000-4000-a000-000000000002', 'cadastros', true),
  ('00000000-0000-4000-a000-000000000002', 'tabelas', true),
  ('00000000-0000-4000-a000-000000000002', 'financeiro', true),
  ('00000000-0000-4000-a000-000000000003', 'cadastros', true),
  ('00000000-0000-4000-a000-000000000003', 'tabelas', true),
  ('00000000-0000-4000-a000-000000000003', 'administrativo', true),
  ('00000000-0000-4000-a000-000000000003', 'juridico', true),
  ('00000000-0000-4000-a000-000000000004', 'cadastros', true),
  ('00000000-0000-4000-a000-000000000004', 'financeiro', true)
ON CONFLICT (tenant_id, module_code) DO NOTHING;

-- ─── Usuários (senha: Teste@123) ───────────────────────────────────────────
INSERT INTO users (id, tenant_id, nome, login, email, senha_hash, tipo, is_controller, is_active) VALUES
  -- Qualidata (Administrador Master de teste)
  ('00000000-0000-4000-b000-000000000001', 'd95450ea-1d7e-4117-813a-8dd9024b68a7',
   'Master Homologação', 'homologacao', NULL,
   '$2b$10$wl52I9Gp.S39VwwzR27zsu/xz.8TGMJXsW2PtfCVTUDjjhSmMNMsG', 'gerente', true, true),
  -- Escritório Demo Completo
  ('00000000-0000-4000-b000-000000000002', '00000000-0000-4000-a000-000000000001',
   'Gerente Demo Completo', 'gerente', NULL,
   '$2b$10$wl52I9Gp.S39VwwzR27zsu/xz.8TGMJXsW2PtfCVTUDjjhSmMNMsG', 'gerente', true, true),
  ('00000000-0000-4000-b000-000000000003', '00000000-0000-4000-a000-000000000001',
   'Operador Demo Completo', 'operador', NULL,
   '$2b$10$wl52I9Gp.S39VwwzR27zsu/xz.8TGMJXsW2PtfCVTUDjjhSmMNMsG', 'operador', false, true),
  -- Empresa Demo Financeiro
  ('00000000-0000-4000-b000-000000000004', '00000000-0000-4000-a000-000000000002',
   'Gerente Demo Financeiro', 'gerente', NULL,
   '$2b$10$wl52I9Gp.S39VwwzR27zsu/xz.8TGMJXsW2PtfCVTUDjjhSmMNMsG', 'gerente', true, true),
  -- Advocacia Demo Jurídico
  ('00000000-0000-4000-b000-000000000005', '00000000-0000-4000-a000-000000000003',
   'Gerente Demo Jurídico', 'gerente', NULL,
   '$2b$10$wl52I9Gp.S39VwwzR27zsu/xz.8TGMJXsW2PtfCVTUDjjhSmMNMsG', 'gerente', true, true),
  -- Cliente Demo Suspenso (login deve ser recusado)
  ('00000000-0000-4000-b000-000000000006', '00000000-0000-4000-a000-000000000004',
   'Gerente Demo Suspenso', 'gerente', NULL,
   '$2b$10$wl52I9Gp.S39VwwzR27zsu/xz.8TGMJXsW2PtfCVTUDjjhSmMNMsG', 'gerente', true, true)
ON CONFLICT (id) DO NOTHING;

-- ─── Dados de exemplo (só se o cliente ainda não tiver nenhum) ──────────────
INSERT INTO pessoas (tenant_id, tipo, nome, cpf_cnpj, email, cidade, uf, tipo_cliente)
SELECT t.id, v.tipo, v.nome || ' (' || t.nome || ')', v.doc, v.email, 'São Paulo', 'SP', true
  FROM tenants t
 CROSS JOIN (VALUES
   ('pf', 'Maria da Silva',        '123.456.789-09',     'maria@exemplo.com'),
   ('pf', 'João Pereira',          '987.654.321-00',     'joao@exemplo.com'),
   ('pj', 'Comercial Exemplo Ltda', '12.345.678/0001-95', 'contato@exemplo.com')
 ) AS v(tipo, nome, doc, email)
 WHERE t.id IN ('00000000-0000-4000-a000-000000000001',
                '00000000-0000-4000-a000-000000000002',
                '00000000-0000-4000-a000-000000000003')
   AND NOT EXISTS (SELECT 1 FROM pessoas p WHERE p.tenant_id = t.id);

INSERT INTO fin_receitas (tenant_id, data, numero_documento, total_liquido, status, observacoes)
SELECT t.id, CURRENT_DATE - (n * 7), 'REC-' || n, 1000 + n * 250, CASE WHEN n % 2 = 0 THEN 'quitado' ELSE 'aberto' END,
       'Receita de exemplo (homologação)'
  FROM tenants t CROSS JOIN generate_series(1, 5) n
 WHERE t.id IN ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-000000000002')
   AND NOT EXISTS (SELECT 1 FROM fin_receitas r WHERE r.tenant_id = t.id);

INSERT INTO fin_despesas (tenant_id, data_compra, numero_documento, total_compra, status, observacoes)
SELECT t.id, CURRENT_DATE - (n * 5), 'DESP-' || n, 300 + n * 90, 'aberto', 'Despesa de exemplo (homologação)'
  FROM tenants t CROSS JOIN generate_series(1, 4) n
 WHERE t.id IN ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-000000000002')
   AND NOT EXISTS (SELECT 1 FROM fin_despesas d WHERE d.tenant_id = t.id);

-- ─── Perfil de acesso do operador (só consulta no Financeiro + Pessoas) ─────
INSERT INTO profiles (tenant_id, nome, descricao)
SELECT '00000000-0000-4000-a000-000000000001', 'Operador Financeiro (demo)', 'Perfil de teste: consulta Pessoas, Receitas e Despesas'
 WHERE NOT EXISTS (SELECT 1 FROM profiles WHERE tenant_id = '00000000-0000-4000-a000-000000000001'
                     AND nome = 'Operador Financeiro (demo)');

INSERT INTO permissions (profile_id, module_code, can_view, can_create, can_edit, can_delete)
SELECT p.id, k.chave, true, k.cria, false, false
  FROM profiles p
 CROSS JOIN (VALUES ('pessoas', false), ('consulta-pessoas', false),
                    ('receitas-consulta', false), ('receitas-lancamento', true),
                    ('despesas-consulta', false)) AS k(chave, cria)
 WHERE p.tenant_id = '00000000-0000-4000-a000-000000000001' AND p.nome = 'Operador Financeiro (demo)'
   AND NOT EXISTS (SELECT 1 FROM permissions x WHERE x.profile_id = p.id AND x.module_code = k.chave);

UPDATE users u SET perfil_id = p.id
  FROM profiles p
 WHERE u.id = '00000000-0000-4000-b000-000000000003' AND u.perfil_id IS NULL
   AND p.tenant_id = '00000000-0000-4000-a000-000000000001' AND p.nome = 'Operador Financeiro (demo)';

COMMIT;
