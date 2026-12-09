# Isolamento por cliente (multi-tenant) e módulos contratados

O Global Office usa **um único banco PostgreSQL para todos os clientes**. Cada cliente
é um registro em `tenants` (a própria Qualidata também é um tenant, CNPJ
26.481.887/0001-70). O isolamento tem três camadas — as três são obrigatórias em
código novo.

## 1. Banco: `tenant_id` obrigatório

- Toda tabela de dados de cliente tem `tenant_id uuid NOT NULL REFERENCES tenants(id)`
  e índice em `tenant_id`.
- Não existe mais "tenant_id NULL = Qualidata". A única exceção são catálogos globais:
  - `eventos` com `tenant_id NULL` = feriados nacionais (só a Qualidata edita);
  - `tabelas_itens` com `tenant_id NULL` = tipos fiscais globais (CFOP, CST…), garantido
    por `CHECK ck_tabelas_itens_tenant_global`.
- Na entidade: `@Column({ name: 'tenant_id', type: 'uuid', nullable: false }) tenantId: string;`

## 2. Aplicação: todo acesso filtrado pelo tenant do token

```typescript
import { tenantIdOf, stripProtectedFields } from 'src/common/tenant';

findAll(user: JwtPayload) {
  return this.repo.find({ where: { tenantId: tenantIdOf(user) } });
}

create(body: CreateXDto, user: JwtPayload) {
  return this.repo.save(this.repo.create({ ...stripProtectedFields(body), tenantId: tenantIdOf(user) }));
}

async update(id: number, body: UpdateXDto, user: JwtPayload) {
  const item = await this.findOne(id, user);          // findOne já filtra por tenant
  Object.assign(item, stripProtectedFields(body));    // nunca Object.assign(item, body)
  return this.repo.save(item);
}
```

- `tenantIdOf(user)` lança 403 se o usuário não tiver tenant — **nunca** use
  `user.tenantId` direto em um `where`. O TypeORM, por padrão, ignora condições com
  `null`/`undefined` (`where: { tenantId: null }` devolve todos os clientes). A conexão
  está configurada com `invalidWhereValuesBehavior: 'throw'` para transformar esse
  erro em exceção, mas não conte com isso.
- `stripProtectedFields` remove `id`, `tenantId`, datas de controle e `chave` do corpo.
  Além disso, todo `tenantId`/`tenant_id` enviado no corpo da requisição é descartado
  globalmente (`app.setup.ts`).
- Ao carregar registros relacionados por id (ex.: nome do coordenador, grupo da pessoa),
  filtre também pelo tenant — o id pode ter vindo do cliente.
- Query builder / SQL puro: sempre `AND x.tenant_id = :tenantId`.

## 3. PostgreSQL: Row Level Security (RLS)

- A migration `EnableRowLevelSecurity` liga RLS e a policy `tenant_isolation` em todas
  as tabelas com `tenant_id`. **Tabela nova com `tenant_id` precisa ganhar a mesma
  policy na própria migration**:

  ```sql
  ALTER TABLE minha_tabela ENABLE ROW LEVEL SECURITY;
  CREATE POLICY tenant_isolation ON minha_tabela
    USING (app_rls_bypass() OR tenant_id = app_current_tenant())
    WITH CHECK (app_rls_bypass() OR tenant_id = app_current_tenant());
  ```

- A aplicação informa o tenant ativo em cada conexão (`src/common/tenant/rls-connection.ts`).
  Clientes: só o próprio tenant. Qualidata, rotas públicas e rotinas agendadas: bypass.
- O RLS só vale se a API conectar com um usuário que **não** seja dono das tabelas nem
  superusuário (`scripts/rls/create-app-role.sql`). Migrations rodam com o dono
  (`POSTGRES_MIGRATION_USER`).

## Módulos contratados

- Módulos ativos de cada cliente ficam em `tenant_modules` (fonte única para o
  `ModuleGuard`, o menu e o login). O contrato do Cadastro de Pessoas é copiado para lá
  ao salvar (`TenantProvisioningService.syncContrato`).
- **Toda rota precisa declarar sua proteção** — o teste `module-coverage.spec.ts` falha
  se faltar:
  - `@RequireModule('financeiro')` — 403 se o cliente não contratou (com vários códigos,
    basta um);
  - `@NoModuleRequired()` — rota comum a todos os clientes;
  - `@RequireMaster()` — só Qualidata;
  - `@Public()` — sem login.
- Mapeamento atual: `administrativo/*` → administrativo; `financeiro/*` → financeiro;
  `cadastros/advogados*` → juridico; `cadastros/{impostos,contas-financeiras,
  formas-pagamento,plano-contas,estrutura-dre}` → financeiro; demais `cadastros/*` →
  qualquer um dos três; `whatsapp/*` → whatsapp; `ia/*` → ia.
- Ao criar o controller do Jurídico, use `@RequireModule('juridico')` na classe.

## Testes

- Unitários: `npm test` (inclui guard, helpers, RLS hook e cobertura de rotas).
- Integração com banco real: `npm run test:e2e:tenancy` (veja o cabeçalho de
  `test/tenant-isolation.e2e-spec.ts` para as variáveis de ambiente).
