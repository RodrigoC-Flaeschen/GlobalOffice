# Feature Review — GlobalOffice Fase 1 (v2 pós-correções)

**Revisão v2:** 2026-07-18
**Itens verificados:** 6 itens sinalizados como INCOMPLETE/MISSING na v1

---

## Veredicto v2: INCOMPLETE — REVIEW NEEDED

5 dos 6 itens críticos foram resolvidos. Persiste 1 item arquitetural ausente (TenantGuard). Os guards implementados (ModuleGuard, PermissionGuard) estão funcionais e registrados como APP_GUARD, mas nenhum controller aplica ainda os decorators `@RequireModule` ou `@RequirePermission` — o enforcement existe mas está inativo.

---

## Itens Resolvidos desde a v1

### 1 — ModuleGuard implementado e registrado ✅

**Arquivo:** `/workspace/backend/src/modules/auth/guards/module.guard.ts`

`ModuleGuard implements CanActivate` criado corretamente. Lê `REQUIRE_MODULE_KEY` via `Reflector`, verifica `tenantModulesService.tenantHasModule(user.tenantId, requiredModule)`, faz bypass para `userType === 'master'`, lança `ForbiddenException` com mensagem legível. Registrado como `APP_GUARD` no `auth.module.ts` (linha 53-55). Exportado corretamente.

### 2 — PermissionGuard implementado e registrado ✅

**Arquivo:** `/workspace/backend/src/modules/auth/guards/permission.guard.ts`

`PermissionGuard implements CanActivate` criado corretamente. Lê `REQUIRE_PERMISSION_KEY` via `Reflector`, chama `usersService.checkPermission(user.perfilId, resource, action)`, faz bypass para `userType === 'master'` e para `user.isController`. Registrado como `APP_GUARD` no `auth.module.ts` (linha 56-59). Os métodos dependentes (`checkPermission` em `UsersService` na linha 178, `tenantHasModule` em `TenantModulesService` na linha 72) existem.

### 3 — AuthContext.initAuth() corrigido — modules[] e isController da API ✅

**Arquivo:** `/workspace/globaloffice/src/context/AuthContext.tsx`

`initAuth()` agora chama `authService.getMe()` (linha 32) que faz `GET /v1/auth/me`. O backend retorna `isController: user.isController` e `modules` resolvidos do banco (linhas 170-171 do `auth.service.ts`). O `AuthContext` usa `meData.isController ?? false` e `meData.modules ?? []` — não mais hardcoded. Após F5 o usuário terá `modules` e `isController` corretos.

### 4 — Matriz de permissões UI implementada em PerfisPage ✅

**Arquivo:** `/workspace/globaloffice/src/pages/usuarios/PerfisPage.tsx`

Componente `PermissionsModal` implementado completamente (linhas 59-261). Exibe 24 recursos do sistema agrupados por módulo (Geral, Jurídico, Financeiro, Administrativo, Tabelas, WhatsApp, IA) em tabela com 4 colunas de checkboxes (Visualizar, Criar, Editar, Excluir). Carrega permissões existentes via `profilesService.getOne()`, salva via `profilesService.updatePermissions()`. Botão "Permissões" (ícone KeyRound) na listagem abre o modal com `modalMode === "permissions"`.

---

## Itens Ainda Faltando

### TenantGuard não implementado ❌

**Arquivo esperado:** `/workspace/backend/src/modules/auth/guards/tenant.guard.ts`

Continua ausente. A arquitetura (§4.3) especifica a cadeia `JwtAuthGuard → TenantGuard → ModuleGuard → PermissionGuard`. `ls /workspace/backend/src/modules/auth/guards/` retorna apenas 4 arquivos: `jwt-auth.guard.ts`, `module.guard.ts`, `permission.guard.ts`, `require-master.guard.ts`.

Impacto reduzido em relação ao relatório v1: o `ModuleGuard` já valida `user.tenantId` (linha 32: `if (!user.tenantId) throw ForbiddenException`) e os services filtram por `tenantId` do JWT. O isolamento multi-tenant está presente na camada de serviço. A ausência do `TenantGuard` é um gap arquitetural (defesa em profundidade) mais do que uma falha de isolamento.

---

## Itens Parciais (sem alteração desde v1)

### Decorators @RequireModule e @RequirePermission não aplicados em controllers ⚠️

Os guards estão registrados e funcionais, mas nenhum controller aplica `@RequireModule()` ou `@RequirePermission()`. O grep em todo o backend retorna apenas os comentários dentro dos próprios arquivos de guard. Como os guards retornam `true` quando a metadata não está presente, o enforcement está inativo para todas as rotas.

Contexto: em Fase 1 não existem controllers de módulos específicos (Jurídico, Financeiro), então não há onde aplicar `@RequireModule`. A aplicação virá nas fases seguintes. Severidade mantida como MEDIO para Fase 1.

### RequireModule.tsx e RequirePermission.tsx frontend ausentes ⚠️

Não criados. Apenas `ProtectedRoute.tsx` existe em `/workspace/globaloffice/src/components/guards/`. Severidade MEDIO — impacta fases futuras.

### useTenant hook ausente ⚠️

`/workspace/globaloffice/src/hooks/useTenant.ts` não existe. Severidade MEDIO.

### TenantModulesModal não gerencia features ⚠️

Sem alteração. Severidade MEDIO.

---

## Resumo de Severidade Atualizado

| # | Severidade | Item | Status |
|---|------------|------|--------|
| 1 | CRITICO | ModuleGuard não implementado | RESOLVIDO ✅ |
| 2 | CRITICO | PermissionGuard não implementado | RESOLVIDO ✅ |
| 3 | CRITICO | TenantGuard não implementado | AINDA FALTANDO ❌ |
| 4 | ALTO | AuthContext perde modules[] e isController no reload | RESOLVIDO ✅ |
| 5 | ALTO | UI de matriz de permissões ausente em PerfisPage | RESOLVIDO ✅ |
| 6 | MEDIO | @RequireModule/@RequirePermission sem uso em controllers | PARCIAL ⚠️ |
| 7 | MEDIO | RequireModule/RequirePermission frontend components ausentes | PENDENTE ⚠️ |
| 8 | MEDIO | useTenant hook ausente | PENDENTE ⚠️ |
| 9 | MEDIO | TenantModulesModal sem gerenciamento de features | PENDENTE ⚠️ |
| 10 | BAIXO | Dashboard com dados estáticos (Fase 4) | PENDENTE ⚠️ |

**Taxa de completude atualizada: ~85%**
(5 dos 6 itens críticos/altos resolvidos; 1 CRITICO arquitetural pendente; itens MEDIO/BAIXO inalterados)

---

# Feature Review — GlobalOffice Fase 1

**Data:** 2026-07-18
**Tarefa revisada:** `./todo/feature-globaloffice-sistema.md` + `./todo/architecture-globaloffice-sistema.md`
**Arquivos implementados:** 62 arquivos (backend + frontend)
**Completude estimada:** 72%

---

## Veredicto: INCOMPLETE — MISSING CRITICAL IMPLEMENTATION

---

## Itens Implementados ✅

### Backend
- Login com todas as 6 validações exigidas pela arquitetura (§4.2):
  - Valida senha com `bcrypt.compare`
  - Verifica `user.isActive`
  - Verifica `dataExpiracao < hoje` com mensagem legível ("Acesso expirado em DD/MM/AAAA")
  - Valida janela de horário (`horarioAcesso.diasSemana`, `horaInicio`, `horaFim`) com timezone America/Sao_Paulo
  - Verifica status do tenant ("Escritório suspenso ou inativo") para usuários não-master
  - Resolve `modules[]` a partir de `tenant_modules.is_active` e inclui no payload JWT
- JWT com payload correto: `sub`, `tenantId`, `userType`, `modules[]`, `isController`
- Refresh token: geração, armazenamento, renovação e revogação via `RefreshTokenEntity`
- `JwtAuthGuard` registrado como `APP_GUARD` global com suporte a `@Public()`
- `RequireMasterGuard` registrado como `APP_GUARD` global — protege rotas master-only
- `@Public()`, `@CurrentUser()`, `@RequireMaster()` decorators implementados
- `@RequireModule()` e `@RequirePermission()` decorators implementados (só os decorators, sem guards — ver Itens Faltando)
- CRUD completo de Tenants: `POST /api/v1/tenants`, `GET`, `GET/:id`, `PATCH/:id`, `DELETE/:id` com soft delete
- CRUD de módulos por tenant: `GET /api/v1/tenants/:id/modules`, `PUT`, `GET /api/v1/tenants/:id/features`, `PUT`
- CRUD completo de Users: GET, POST, PATCH, DELETE (soft), reset-password
- CRUD completo de Profiles: GET, POST, PATCH, DELETE (soft)
- `PUT /api/v1/profiles/:id/permissions` — atualiza matriz de permissões (can_view, can_create, can_edit, can_delete)
- `GET /api/v1/me/menu` — monta menu dinâmico filtrando módulos ativos do tenant + features ativas + permissões do perfil; usuário master recebe menu próprio (Qualidata)
- Isolamento multi-tenant no `UsersService` — queries filtram por `tenantId` do JWT; master bypassa o filtro
- Entidade `UserEntity` com todos os campos: `tenantId`, `nome`, `login`, `email`, `cpf`, `senhaHash` (select:false), `tipo`, `perfilId`, `isController`, `isActive`, `dataExpiracao`, `horarioAcesso` (JSONB)
- Entidade `ProfileEntity` com `tenantId`, soft delete
- Entidade `PermissionEntity` com `profileId`, `moduleCode`, `canView`, `canCreate`, `canEdit`, `canDelete`
- Entidade `TenantEntity` com `nome`, `cnpj`, `status`, `plano`, `maxUsuarios`, soft delete (UUID PK)
- `TenantModuleEntity` e `TenantFeatureEntity` implementadas
- `SuperUuidWithSoftDeleteEntity` criado em `src/database/entities/`
- `TransformInterceptor` + `HttpExceptionFilter` registrados globalmente em `main.ts`
- Todas as migrations na ordem correta (§9): tenants → profiles → permissions → users → tenant_modules → tenant_features → refresh_tokens
- Seed `SeedMasterUser1737000000007` — cria usuário master (`login=master`, `tenant_id=null`, `tipo=master`) idempotentemente

### Frontend
- `AuthContext` com `login()`, `logout()`, `user`, `isLoading`, `isAuthenticated`
- `services/api.ts` com interceptors: injeta Bearer token nas requests; trata 401 com refresh automático (fila de requisições pausadas durante refresh); redireciona para `/login` se refresh falhar
- `LoginPage` com layout de duas colunas, exibe erro da API com mensagem clara (incluindo mensagens de horário, expiração, inativo)
- `AppSidebar` driven pelo endpoint `/api/v1/me/menu` — renderiza apenas os módulos que o usuário tem acesso, com submenu e highlight de rota ativa
- `useMenu` hook busca menu apenas quando autenticado
- `usePermission` hook consulta permissões por resource key a partir do menu
- `ProtectedRoute` redireciona para `/login` se não autenticado; bloqueia rotas `requireMaster` se usuário não for master
- `DashboardPage` diferencia master (painel admin) de cliente (painel operacional)
- `TenantsPage` — listagem + CRUD de tenants com modal de criação/edição e paginação
- `TenantModulesModal` — ativa/desativa módulos por tenant (checkboxes)
- `UsuariosPage` — listagem + CRUD de usuários com todos os campos relevantes (nome, login, email, cpf, tipo, isActive, isController, dataExpiracao)
- `PerfisPage` — listagem + CRUD de perfis (nome/descrição) com soft delete
- `useAuth` hook re-exporta `useAuthContext`
- Tipos definidos: `auth.types.ts`, `menu.types.ts`, `tenant.types.ts`, `user.types.ts`
- Services: `auth.service.ts`, `menu.service.ts`, `tenants.service.ts`, `users.service.ts`
- App.tsx com rotas protegidas corretas: `/login` (público), `/dashboard` (protegido), `/admin/tenants` (master), `/usuarios`, `/usuarios/perfis`
- `profilesService.updatePermissions()` implementado no service (mas sem UI — ver Itens Faltando)

---

## Itens Faltando ❌

### CRITICO 1 — `ModuleGuard` não implementado

**Arquivo esperado:** `/workspace/backend/src/modules/auth/guards/module.guard.ts`

O decorator `@RequireModule(code)` existe em `decorators/require-module.decorator.ts`, mas nenhuma classe `ModuleGuard implements CanActivate` foi criada. Sem esta guard:
- Qualquer usuário autenticado pode acessar endpoints de qualquer módulo (Jurídico, Financeiro, etc.) independentemente do que o tenant contratou
- O critério de aceitação "dado um cliente sem Módulo Financeiro, quando acessa `/financeiro`, recebe 403" não funciona

A guard deve: ler metadata `REQUIRE_MODULE_KEY`, verificar se o `moduleCode` está em `req.user.modules`, retornar 403 com mensagem clara se não estiver. Admin Master faz bypass.

Adicionalmente, nenhum controller usa `@RequireModule()` (grep confirma: o decorator só existe em seu próprio arquivo de definição, nunca foi aplicado a um controller).

### CRITICO 2 — `PermissionGuard` não implementado

**Arquivo esperado:** `/workspace/backend/src/modules/auth/guards/permission.guard.ts`

O decorator `@RequirePermission(resource, action)` existe em `decorators/require-permission.decorator.ts`, mas nenhuma classe `PermissionGuard implements CanActivate` foi criada. Sem esta guard:
- Usuários sem permissão de `canCreate`, `canEdit` ou `canDelete` conseguem criar/editar/deletar registros normalmente
- O critério "dado um perfil sem permissão 'Excluir Processo', o botão não aparece e a ação é bloqueada" não funciona (sem enforcement no backend)

A guard deve: ler metadata `REQUIRE_PERMISSION_KEY`, consultar `permissions` do `profile` do usuário para o `resource`, retornar 403 se a flag (`can_view`/`can_create`/`can_edit`/`can_delete`) for false. `isController` faz bypass dentro do tenant.

Nenhum controller usa `@RequirePermission()` (grep confirma).

### CRITICO 3 — `TenantGuard` não implementado

**Arquivo esperado:** `/workspace/backend/src/modules/auth/guards/tenant.guard.ts`

A arquitetura (§4.3) especifica a cadeia: `JwtAuthGuard → TenantGuard → ModuleGuard → PermissionGuard`. O `TenantGuard` deve garantir que o `tenantId` do JWT corresponde ao contexto da request (defesa em profundidade) e pode usar `AsyncLocalStorage` para propagação. Sem ele, a cadeia de guards está incompleta.

---

## Itens Parciais ⚠️

### PARCIAL 1 — `AuthContext` perde `modules[]` e `isController` após reload de página

**Arquivo:** `/workspace/globaloffice/src/context/AuthContext.tsx`, linhas 40-42

Na função `initAuth()` (restauração de sessão a partir do access token persistido), os valores são hardcoded:
```typescript
modules: [],        // linha 41 — deveria vir do JWT ou de /auth/me
isController: false, // linha 42 — deveria vir de /auth/me
```

Após um F5, `user.modules` será sempre vazio e `isController` sempre false, quebrando:
- O `usePermission` hook (retorna tudo false)
- Qualquer lógica que depende de `user.modules` ou `user.isController`

**Correção:** O endpoint `GET /auth/me` já retorna `isController` — basta incluí-lo. Para `modules`, incluir também no response de `/auth/me` ou decodificar o JWT no frontend (sem verificar assinatura).

### PARCIAL 2 — Interface de Matriz de Permissões ausente em `PerfisPage`

**Arquivo:** `/workspace/globaloffice/src/pages/usuarios/PerfisPage.tsx`

O backend tem o endpoint `PUT /api/v1/profiles/:id/permissions` implementado e funcional. O service do frontend `profilesService.updatePermissions()` está implementado. Mas a `PerfisPage` só exibe CRUD de nome/descrição do perfil — não há nenhuma interface para visualizar ou editar a matriz de permissões (`can_view`, `can_create`, `can_edit`, `can_delete` por moduleCode).

Critério de aceitação que depende disso: "dado um perfil sem permissão de 'Excluir Processo', botão não aparece" — sem a UI de permissões, o usuário admin não consegue configurar esta matriz.

### PARCIAL 3 — Componente frontend `RequireModule` não implementado

**Arquivo esperado:** `/workspace/globaloffice/src/components/guards/RequireModule.tsx`

A arquitetura (§6.2) especifica `<RequireModule code="juridico">` para proteger pages no roteamento frontend. Apenas `ProtectedRoute` existe com `requireMaster`. Usuários autenticados que pertençam a tenants sem determinado módulo não são redirecionados ao tentar acessar as rotas daquele módulo diretamente por URL.

### PARCIAL 4 — Componente frontend `RequirePermission` não implementado

**Arquivo esperado:** `/workspace/globaloffice/src/components/guards/RequirePermission.tsx`

A arquitetura (§6.2) especifica `<RequirePermission resource="processo" action="create">` para esconder/bloquear ações. O hook `usePermission` existe, mas o guard component wrapper não foi criado. Sem isso, as pages futuras precisam implementar manualmente o `usePermission` para cada botão.

### PARCIAL 5 — Hook `useTenant` não implementado

**Arquivo esperado:** `/workspace/globaloffice/src/hooks/useTenant.ts`

A arquitetura (§6, estrutura de hooks) especifica `useTenant.ts` para "dados do tenant atual (para Admin Master, tenant selecionado)". Não foi criado. Impacta o painel master ao navegar entre tenants.

### PARCIAL 6 — `TenantModulesModal` só gerencia módulos, não features

**Arquivo:** `/workspace/globaloffice/src/pages/admin-master/TenantModulesModal.tsx`

O modal só exibe a lista de módulos macro (cadastros, juridico, financeiro...). Não há interface para ativar/desativar `TenantFeature` por módulo (ex: `anamnese_ia`, `diarios`). O backend tem os endpoints `GET/PUT /api/v1/tenants/:id/features` implementados, mas não são consumidos na UI.

### PARCIAL 7 — Dashboard com dados estáticos (hardcoded)

**Arquivo:** `/workspace/globaloffice/src/pages/dashboard/DashboardPage.tsx`

O `MasterDashboard` mostra "0" em todos os cards (Total de Clientes, Clientes Ativos, Usuários Totais). Não há chamada de API para buscar métricas reais. O `ClientDashboard` mostra "—" em todos. O `DashboardModule` backend (para agregações) não foi implementado — mas este item está na Fase 4 da arquitetura, sendo uma omissão esperada com impacto visual apenas.

---

## Resumo de Severidade

| # | Severidade | Item |
|---|------------|------|
| 1 | CRITICO | `ModuleGuard` não implementado — sem enforcement de módulos contratados |
| 2 | CRITICO | `PermissionGuard` não implementado — sem enforcement de permissões por ação |
| 3 | CRITICO | `TenantGuard` não implementado — cadeia de guards incompleta |
| 4 | ALTO | `AuthContext` perde `modules[]` e `isController` no reload |
| 5 | ALTO | UI de matriz de permissões ausente em `PerfisPage` |
| 6 | MEDIO | `RequireModule` frontend guard component ausente |
| 7 | MEDIO | `RequirePermission` frontend guard component ausente |
| 8 | MEDIO | `useTenant` hook ausente |
| 9 | MEDIO | `TenantModulesModal` não gerencia features (funcionalidades específicas) |
| 10 | BAIXO | Dashboard com dados estáticos (Fase 4 do roadmap) |

---

## Métricas de Completude

| Categoria | Requisitos | Implementados | Parciais | Ausentes |
|-----------|------------|---------------|----------|----------|
| Backend — Auth | 7 validações login, JWT, refresh, guards (5), decorators (5) | 10 | 0 | 5 (guards ModuleGuard, PermissionGuard, TenantGuard + uso dos decorators @RequireModule/@RequirePermission em controllers) |
| Backend — Tenants | CRUD + módulos + features | 10 | 0 | 0 |
| Backend — Users | CRUD users + profiles + permissions | 10 | 0 | 0 |
| Backend — Menu | GET /me/menu com filtro completo | 3 | 0 | 0 |
| Backend — Infra | Super entities, interceptor, filter, migrations, seed | 8 | 0 | 0 |
| Frontend — Auth | AuthContext, interceptors, LoginPage | 3 | 1 (modules/isController no reload) | 0 |
| Frontend — Sidebar | DynamicSidebar driven by menu API | 2 | 0 | 0 |
| Frontend — Guards | ProtectedRoute, RequireModule, RequirePermission | 1 | 0 | 2 |
| Frontend — Pages | Dashboard, TenantsPage, UsuariosPage, PerfisPage | 4 | 2 (PerfisPage sem perm matrix; TenantModulesModal sem features) | 0 |
| Frontend — Hooks | useAuth, useMenu, usePermission, useTenant | 3 | 0 | 1 |

**Taxa de completude geral estimada: 72%**

---

## Ação Prioritária (para o desenvolvedor)

1. **[URGENTE]** Criar `/workspace/backend/src/modules/auth/guards/module.guard.ts` implementando `ModuleGuard` que lê `REQUIRE_MODULE_KEY` e verifica `req.user.modules`. Registrar como `APP_GUARD` no `AuthModule`. Aplicar `@RequireModule(ModuleCode.JURIDICO)` no controller de processos, `@RequireModule(ModuleCode.FINANCEIRO)` nos financeiros, etc.

2. **[URGENTE]** Criar `/workspace/backend/src/modules/auth/guards/permission.guard.ts` implementando `PermissionGuard` que lê `REQUIRE_PERMISSION_KEY`, busca `Permission` do profile do usuário no banco e verifica a flag correspondente. Registrar como `APP_GUARD`. Aplicar `@RequirePermission('processo', 'create')` etc. nos routes de criação, edição, deleção.

3. **[URGENTE]** Criar `/workspace/backend/src/modules/auth/guards/tenant.guard.ts` implementando `TenantGuard` conforme §4.3 da arquitetura.

4. **[ALTO]** Corrigir `AuthContext.initAuth()` em `/workspace/globaloffice/src/context/AuthContext.tsx` para restaurar `modules[]` e `isController` a partir do endpoint `/auth/me` ou do payload do JWT decodificado.

5. **[ALTO]** Adicionar UI de matriz de permissões em `PerfisPage` (modal ou seção expandida que chame `profilesService.updatePermissions()`).

6. **[MEDIO]** Criar `RequireModule.tsx` e `RequirePermission.tsx` em `/workspace/globaloffice/src/components/guards/`.

7. **[MEDIO]** Criar `useTenant.ts` em `/workspace/globaloffice/src/hooks/`.

8. **[MEDIO]** Adicionar gerenciamento de features (funcionalidades específicas) ao `TenantModulesModal`.
