-- ============================================================================
-- Dados de teste do ambiente de HOMOLOGAÇÃO / DESENVOLVIMENTO
-- ============================================================================
-- A homologação começa vazia: só a Qualidata (cliente master, criado pelas
-- migrations) e um usuário master de teste para entrar no sistema.
--
-- Os clientes de demonstração NÃO ficam aqui: os testes de navegador criam
-- cada um pela API, como a Qualidata faria na tela de Clientes, e cada cliente
-- ganha o próprio banco (veja e2e/preparar-clientes.ts).
--
-- Idempotente (ON CONFLICT DO NOTHING). NUNCA rodar em produção.
-- Senha do usuário abaixo: Teste@123
-- ============================================================================

INSERT INTO users (id, tenant_id, nome, login, email, senha_hash, tipo, is_controller, is_active) VALUES
  ('00000000-0000-4000-b000-000000000001', 'd95450ea-1d7e-4117-813a-8dd9024b68a7',
   'Master Homologação', 'homologacao', NULL,
   '$2b$10$wl52I9Gp.S39VwwzR27zsu/xz.8TGMJXsW2PtfCVTUDjjhSmMNMsG', 'gerente', true, true)
ON CONFLICT (id) DO NOTHING;
