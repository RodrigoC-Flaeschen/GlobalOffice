# Global Office — regras para o Claude

Sistema de gestão multi-cliente (SaaS) da Qualidata Informática, com três módulos
contratáveis juntos ou separados — **Administrativo, Financeiro e Jurídico** — além de
Cadastros/Tabelas comuns, WhatsApp, IA e robôs de captura.

- Escreva issues, comentários, PRs e mensagens de commit em **português do Brasil**,
  em linguagem simples: o dono do produto não é programador.
- Código e nomes técnicos seguem o padrão já existente no repositório.

## Estrutura

| Pasta | O quê |
|---|---|
| `backend/` | API NestJS 11 + TypeORM + PostgreSQL 16 (`/api/v1/...`, Swagger em `/api/docs`) |
| `globaloffice/` | Frontend React 19 + Vite + Tailwind |
| `site/` | Site institucional (Next.js) |
| `e2e/` | Testes de navegador (Playwright) |
| `docs/` | Documentação, histórico de análises, guias de teste |

## Regras que não podem ser quebradas

1. **Isolamento por cliente (tenant).** **Cada cliente tem o próprio banco** (`GlobalOffice_001`, `GlobalOffice_002`... numeração sequencial, ver `docs/BANCO-POR-CLIENTE.md`): a conexão
   vai sozinha para o banco do cliente da requisição. Dados centrais (clientes, módulos
   contratados, `sistema_configs`, índices de correção, dados da Qualidata) são lidos com
   `TenantContext.runCentral(...)`; a Qualidata agindo no banco de um cliente usa
   `TenantContext.runInTenant(...)`. Toda migration roda também nos bancos dos clientes
   (`node dist/scripts/bancos-clientes.js`).
   As tabelas de negócio, de login (`users`, `profiles`) e os catálogos **não têm `tenant_id`
   nem RLS**: o banco separado é o isolamento. Só o cadastro central de módulos
   (`tenant_modules`, `tenant_features`) guarda o cliente na linha, filtrado com
   `tenantIdOf(user)`. O cliente vem sempre do token, nunca do corpo da requisição
   (`stripProtectedFields` descarta `id`, `tenantId` e `global`). Item global de catálogo
   (feriado nacional, tabela fiscal) tem `global = true`, é mantido pela Qualidata no banco
   central e copiado para cada cliente.
2. **Módulos contratados.** Todo controller declara `@RequireModule(...)` (ou é explicitamente
   comum a todos). O teste `module-coverage.spec.ts` falha se uma rota nascer sem proteção.
   O menu (`me/menu`) precisa refletir os mesmos módulos que a API libera.
3. **Migrations** novas em `backend/src/database/migrations`, sempre com `down`. Tabela nova
   **não** ganha `tenant_id` nem RLS (ver migrations 142 a 144); unicidade (CPF/CNPJ, login
   etc.) vale para o banco todo.
4. **Testes acompanham a mudança.** Regra de negócio → teste unitário; regra de acesso/tenant →
   teste de integração (`backend/test/*.e2e-spec.ts`); fluxo de tela → teste Playwright em `e2e/tests`.
   Veja `docs/TESTES.md`.

## Comandos

```bash
# Ambiente completo (banco + API + frontend + dados de teste)
docker compose up -d --build        # http://localhost:8080

# Backend
cd backend && npm ci && npm test                      # unitários
npm run test:e2e:tenancy                              # integração (precisa de Postgres, ver docs/TESTES.md)
npm run migration:run -- -t none                      # migrations

# Frontend
cd globaloffice && npm ci && npm run build:app

# E2E (com o docker compose rodando)
cd e2e && npm ci && npx playwright install chromium && npm test
```

Logins de teste: `HOMOLOGACAO.md` (senha `Teste@123`). A homologação nasce só com a Qualidata;
os clientes de demonstração são criados pela API em `e2e/preparar-clientes.ts`.

## Dívidas conhecidas (não piorar)

- Frontend: erros de tipo zerados — `npm run typecheck` bloqueia no CI. Lint ainda tem erros
  antigos (informativo). Não adicionar novos.
- Backend: lint com muitos erros antigos (informativo no CI).
