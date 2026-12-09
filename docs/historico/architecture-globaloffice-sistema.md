# Architecture Document — Sistema GlobalOffice

## Overview

- **Feature**: Sistema GlobalOffice — Plataforma multi-módulo SaaS para escritórios de advocacia
- **Scope**: Full-stack (Backend NestJS + Frontend React/TailAdmin)
- **Created**: 2026-07-18
- **Requirements file**: `/workspace/todo/feature-globaloffice-sistema.md`
- **Card UUID**: 029e51a5-cadd-46d7-8995-a1def0998231
- **Modelo**: Multi-tenant SaaS, dados isolados por `tenant_id`
- **Plataformas alvo**: Web (desktop), Tablet, Mobile (layout responsivo TailAdmin)
- **PRIORIDADE #1**: Controle de acesso e módulos por cliente (fundação do sistema)

> **Nota sobre o padrão do projeto**: este documento foi construído a partir da inspeção do código real existente
> (`/workspace/backend/src/modules/hello-world/*` e `/workspace/globaloffice/src/*`). Todas as convenções
> abaixo derivam desse código-base, não de um `./.rules/` (que ainda não existe no repositório). Onde uma
> decisão nova precisa ser tomada, ela está sinalizada em um bloco **DECISÃO**.

---

## Convenções do Projeto (extraídas do código existente)

Estas convenções são **obrigatórias** e devem ser seguidas em todos os módulos novos, pois já são o padrão
do backend `hello-world` e do frontend TailAdmin:

### Backend (NestJS 11 + TypeORM 0.3 + PostgreSQL)
- **Rotas**: prefixo global `api` (`main.ts` → `app.setGlobalPrefix('api')`) + versionamento por URI
  (`VersioningType.URI`). Um controller declarado como `@Controller({ path: 'processos', version: '1' })`
  responde em **`/api/v1/processos`**.
- **Padrão Use-Case**: cada operação é uma classe `XUseCaseImpl` que implementa uma interface `XUseCase`
  (pasta `use-cases/interfaces`). Os `Impl` são registrados em `providers` e `exports` do módulo e injetados
  no controller. **Não** colocar lógica de negócio no controller.
- **Entidades base**: herdar de `SuperWithSoftDeleteEntity` (id `SERIAL`, `created_at`, `updated_at`,
  `deleted_at` — todos `timestamptz`, colunas em snake_case via `name:`). Usar `SuperEntity` quando não
  precisar de soft-delete.
- **Colunas**: nome físico em `snake_case` (`@Column({ name: 'tenant_id' })`), propriedade TS em `camelCase`.
- **Validação**: `ValidationPipe` global já ativo com `whitelist: true`, `forbidNonWhitelisted: true`,
  `transform: true`. DTOs usam `class-validator` + decorators `@ApiProperty`/`@ApiPropertyOptional` do Swagger.
- **Swagger**: cada controller usa `@ApiTags`, cada rota `@ApiOperation` + `@ApiResponse`. Doc em `/api/docs`.
- **Migrations**: SQL explícito (nunca `synchronize: true` — já está `false` em `app.module.ts` e
  `data-source.ts`). Scripts no `package.json` (`migration:run`, `migration:generate`, etc.).

### Frontend (React 19 + Vite + react-router v7 + axios + TailAdmin)
- **Base pronta**: `layout/AppLayout.tsx`, `AppSidebar.tsx`, `AppHeader.tsx`; `context/SidebarContext.tsx`,
  `ThemeContext.tsx`; `services/api.ts` (axios); componentes UI em `components/ui`, `components/form`,
  `components/common`.
- **Roteamento**: `react-router` v7 (já em uso no `App.tsx`).
- **HTTP**: `axios` centralizado em `services/api.ts` (`VITE_API_URL`).

---

## 1. Visão Geral (Arquitetura de Componentes)

```
┌──────────────────────────────────────────────────────────────────────────────┐
│                         CLIENTES (Web / Tablet / Mobile)                       │
│                        Navegador — layout responsivo TailAdmin                 │
└───────────────────────────────────┬────────────────────────────────────────────┘
                                     │ HTTPS (JSON)  Authorization: Bearer <JWT>
                                     ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│                     FRONTEND — React 19 + Vite (/workspace/globaloffice)       │
│                                                                                │
│   AuthContext ──► apiClient (axios + interceptors: injeta JWT, trata 401/403)  │
│        │                                                                       │
│   DynamicSidebar ◄── GET /api/v1/me/menu  (menu filtrado por módulo+permissão) │
│        │                                                                       │
│   Pages (auth, admin-master, cadastros, juridico, financeiro, ...)             │
│   Guards de rota: <ProtectedRoute>, <RequireModule>, <RequirePermission>       │
└───────────────────────────────────┬────────────────────────────────────────────┘
                                     │ REST /api/v1/*
                                     ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│                  BACKEND — NestJS 11 (/workspace/backend)                       │
│                                                                                │
│   main.ts: prefix 'api' + URI versioning + ValidationPipe global + Swagger     │
│                                                                                │
│   [Guards em cadeia por rota]                                                  │
│   JwtAuthGuard ─► TenantGuard ─► ModuleGuard(@RequireModule) ─► PermissionGuard │
│                                                             (@RequirePermission)│
│        │                                                                       │
│   Controllers ─► Use-Cases (regra de negócio) ─► TypeORM Repositories          │
│                                                                                │
│   Filtro multi-tenant: todo repositório filtra por tenant_id do JWT            │
└──────────────┬───────────────────────────────────────────────┬────────────────┘
               │                                                 │
               ▼                                                 ▼
┌──────────────────────────────┐                 ┌──────────────────────────────┐
│  PostgreSQL (dados isolados   │                 │  Redis (cache de sessão,      │
│  por tenant_id, TypeORM)      │                 │  menu, permissões — opcional  │
│                               │                 │  na Fase 1, recomendado)      │
└──────────────────────────────┘                 └──────────────────────────────┘

Integrações externas (fases futuras): OpenAI/ChatGPT, Google Gemini, WhatsApp, Diários Oficiais.
```

**Fluxo resumido**: Navegador → Frontend (AuthContext injeta JWT via axios) → Backend (cadeia de guards valida
token → tenant → módulo contratado → permissão de ação) → Use-Case → Repository (filtro por `tenant_id`) →
PostgreSQL → resposta padronizada `{ success, data, ... }` → Frontend atualiza UI.

---

## 2. Estrutura de Módulos do Backend (NestJS)

Cada módulo segue o padrão do `hello-world`: `entities/`, `dto/`, `use-cases/` (com `interfaces/`),
`*.controller.ts`, `*.module.ts`. Registrar todos os módulos em `app.module.ts`.

```
/backend/src/modules/
  auth/            — JWT (login, refresh, logout), hashing de senha (bcrypt),
                     guards (JwtAuthGuard, TenantGuard, ModuleGuard, PermissionGuard),
                     decorators (@Public, @CurrentUser, @RequireModule, @RequirePermission),
                     validação de horário de acesso e data de expiração no login.
                     Entities: RefreshToken (opcional). Sem entidade própria de usuário (usa users/).

  tenants/         — CRUD de clientes/escritórios (Admin Master).
                     Entity: Tenant. Use-cases: create, update, list, findOne, activate/deactivate.

  tenant-modules/  — Controle de módulos e funcionalidades contratados por tenant.
                     Entities: TenantModule, TenantFeature.
                     Use-cases: setModuleActive, setFeatureActive, listByTenant, resolveEnabledModules.
                     Fonte da verdade do ModuleGuard e do menu dinâmico.

  users/           — Usuários, perfis e permissões.
                     Entities: User, Profile, Permission.
                     Use-cases CRUD de usuários e perfis + matriz de permissões.
                     Regras: is_controller, data_expiracao, horario_acesso, tipo (master/admin/operacional).

  menu/            — Monta o menu dinâmico (GET /me/menu) cruzando módulos contratados do tenant
                     × permissões do perfil do usuário. Sem entity própria (serviço de composição).

  cadastros/       — Pessoas, Advogados, Empresas/Escritórios.
                     Entities: Pessoa, Advogado, Empresa. CRUD completo com abas.

  juridico/        — Processos, Prazos, Audiências (core da Fase 3) + (futuro) contratos honorários,
                     cobranças, acordos, jurisprudências, anamnese IA, diários.
                     Entities Fase 3: Processo, Prazo, Audiencia.

  financeiro/      — (Fase 4) Receitas, Despesas, Contas, Boletos, Honorários, DRE, Fluxo de Caixa,
                     NFSe, Comissões, Cobrança, Estoque, Propostas.

  administrativo/  — (Fase 4) Agenda, Calendário, Atendimento, Banco de horas, Atividades,
                     Controle de ponto, Tarefas/Kanban, Documentos.

  tabelas/         — Tabelas de configuração do sistema (Foro, TipoAcao, TipoAndamento, Vara, Comarca,
                     etc.). Alguns registros globais, outros por tenant.

  dashboard/       — Métricas e cards por perfil/módulo contratado (agregações de leitura).

  shared/ (comum)  — Não é módulo NestJS; pasta de infraestrutura reutilizável:
                     database/entities (Super*), common/dto (PaginationDto, ApiResponse<T>),
                     common/decorators, common/interceptors (TransformInterceptor), common/filters
                     (HttpExceptionFilter).
```

**Ordem de import em `app.module.ts`**: `AuthModule` → `TenantsModule` → `TenantModulesModule` →
`UsersModule` → `MenuModule` → demais. `AuthModule` deve exportar os guards para uso global (via
`APP_GUARD` para `JwtAuthGuard` + `@Public()` para rotas abertas como login).

---

## 3. Banco de Dados — Schema Principal

> **DECISÃO — Tipo de chave primária**: o `SuperEntity` do projeto usa `id` inteiro (`SERIAL`). Para as
> entidades de **fronteira de segurança/multi-tenant** (`Tenant`, `User`) recomenda-se **UUID** para evitar
> enumeração entre tenants e vazamento de contagem. As entidades operacionais podem manter `SERIAL` herdando
> de `SuperWithSoftDeleteEntity`. Abaixo cada entidade indica o tipo de `id`. Criar um
> `SuperUuidWithSoftDeleteEntity` (variante com `@PrimaryGeneratedColumn('uuid')`) em
> `src/database/entities/` para as entidades UUID.

> **Regra multi-tenant transversal**: toda entidade operacional carrega `tenant_id` (FK → `tenants.id`),
> com índice. Nenhum use-case pode consultar/escrever sem filtrar por `tenant_id` derivado do JWT. Entidades
> globais de tabela de configuração podem ter `tenant_id` NULL (registro global compartilhado).

### 3.1 Entidades de base (Fase 1 — PRIORIDADE #1)

```typescript
// tenants/entities/tenant.entity.ts   (PK: UUID)
@Entity('tenants')
export class Tenant extends SuperUuidWithSoftDeleteEntity {
  @Column({ length: 200 }) nome: string;
  @Column({ length: 18, unique: true }) cnpj: string;
  @Column({ type: 'enum', enum: TenantStatus, default: TenantStatus.ATIVO }) status: TenantStatus;
  // status: 'ativo' | 'inativo' | 'suspenso' | 'trial'
  // createdAt / updatedAt / deletedAt herdados
}

// tenant-modules/entities/tenant-module.entity.ts   (PK: SERIAL)
export enum ModuleCode { JURIDICO='juridico', FINANCEIRO='financeiro', ADMINISTRATIVO='administrativo', TABELAS='tabelas', CADASTROS='cadastros' }

@Entity('tenant_modules')
@Unique(['tenantId', 'moduleCode'])
export class TenantModule extends SuperEntity {
  @Column({ name: 'tenant_id', type: 'uuid' }) tenantId: string;
  @Column({ name: 'module_code', type: 'enum', enum: ModuleCode }) moduleCode: ModuleCode;
  @Column({ name: 'is_active', default: true }) isActive: boolean;
  @Column({ type: 'jsonb', nullable: true }) config: Record<string, unknown> | null;
  @ManyToOne(() => Tenant) @JoinColumn({ name: 'tenant_id' }) tenant?: Tenant;
}

// tenant-modules/entities/tenant-feature.entity.ts   (PK: SERIAL)
@Entity('tenant_features')
@Unique(['tenantId', 'moduleCode', 'featureKey'])
export class TenantFeature extends SuperEntity {
  @Column({ name: 'tenant_id', type: 'uuid' }) tenantId: string;
  @Column({ name: 'module_code', type: 'enum', enum: ModuleCode }) moduleCode: ModuleCode;
  @Column({ name: 'feature_key', length: 80 }) featureKey: string;   // ex: 'anamnese_ia', 'diarios'
  @Column({ name: 'is_active', default: false }) isActive: boolean;
}

// users/entities/user.entity.ts   (PK: UUID)
export enum UserType { MASTER='master', ADMIN='admin', OPERACIONAL='operacional' }

@Entity('users')
@Index(['tenantId', 'email'], { unique: true })
export class User extends SuperUuidWithSoftDeleteEntity {
  @Column({ name: 'tenant_id', type: 'uuid', nullable: true }) tenantId: string | null; // null p/ Admin Master
  @Column({ length: 150 }) nome: string;
  @Column({ length: 14, nullable: true }) cpf: string;
  @Column({ length: 150 }) email: string;
  @Column({ name: 'senha_hash', length: 255, select: false }) senhaHash: string; // nunca retornar por padrão
  @Column({ name: 'perfil_id', nullable: true }) perfilId: number | null;
  @Column({ name: 'is_controller', default: false }) isController: boolean;
  @Column({ name: 'data_expiracao', type: 'date', nullable: true }) dataExpiracao: Date | null;
  @Column({ name: 'horario_acesso', type: 'jsonb', nullable: true }) horarioAcesso: HorarioAcesso | null;
  @Column({ name: 'is_active', default: true }) isActive: boolean;
  @Column({ type: 'enum', enum: UserType, default: UserType.OPERACIONAL }) tipo: UserType;
  @ManyToOne(() => Profile) @JoinColumn({ name: 'perfil_id' }) perfil?: Profile;
}

// Tipo do horario_acesso (jsonb):
// interface HorarioAcesso { diasSemana: number[]; horaInicio: string; horaFim: string; }
// diasSemana: 0=Dom ... 6=Sáb ; horaInicio/horaFim no formato 'HH:mm'

// users/entities/profile.entity.ts   (PK: SERIAL)
@Entity('profiles')
export class Profile extends SuperWithSoftDeleteEntity {
  @Column({ name: 'tenant_id', type: 'uuid', nullable: true }) tenantId: string | null;
  @Column({ length: 100 }) nome: string;
  @OneToMany(() => Permission, (p) => p.profile) permissions?: Permission[];
}

// users/entities/permission.entity.ts   (PK: SERIAL)
@Entity('permissions')
@Unique(['profileId', 'moduleCode'])
export class Permission extends SuperEntity {
  @Column({ name: 'profile_id' }) profileId: number;
  @Column({ name: 'module_code', length: 60 }) moduleCode: string; // 37+ módulos → string, não enum
  @Column({ name: 'can_view', default: false }) canView: boolean;
  @Column({ name: 'can_create', default: false }) canCreate: boolean;
  @Column({ name: 'can_edit', default: false }) canEdit: boolean;
  @Column({ name: 'can_delete', default: false }) canDelete: boolean;
  @ManyToOne(() => Profile, (p) => p.permissions) @JoinColumn({ name: 'profile_id' }) profile?: Profile;
}
```

> **DECISÃO — `Permission.moduleCode` como string**: os requisitos citam "37+ módulos configuráveis" (granularidade
> de recurso, ex.: `processo`, `prazo`, `advogado`), distinta do `ModuleCode` contratado (5 módulos macro).
> Portanto `Permission.moduleCode` é `string` (chave de recurso) e `TenantModule.moduleCode` é o enum macro.
> O `@RequirePermission('processo', 'create')` cruza com `Permission.moduleCode = 'processo'`.

### 3.2 Entidades operacionais — Jurídico (Fase 3)

```typescript
// cadastros/entities/pessoa.entity.ts   (PK: SERIAL)
export enum PessoaTipo { FISICA='fisica', JURIDICA='juridica' }

@Entity('pessoas')
@Index(['tenantId'])
export class Pessoa extends SuperWithSoftDeleteEntity {
  @Column({ name: 'tenant_id', type: 'uuid' }) tenantId: string;
  @Column({ length: 200 }) nome: string;
  @Column({ name: 'cpf_cnpj', length: 18 }) cpfCnpj: string;
  @Column({ type: 'enum', enum: PessoaTipo }) tipo: PessoaTipo;
  @Column({ length: 20, nullable: true }) telefone: string;
  @Column({ length: 150, nullable: true }) email: string;
  @Column({ type: 'jsonb', nullable: true }) enderecos: Endereco[] | null;         // aba Endereço
  @Column({ name: 'dados_financeiros', type: 'jsonb', nullable: true }) dadosFinanceiros: Record<string, unknown> | null; // aba Financeiro
}
// interface Endereco { cep; logradouro; numero; complemento; bairro; cidade; estado; principal: boolean }

// cadastros/entities/advogado.entity.ts   (PK: SERIAL)
@Entity('advogados')
@Index(['tenantId'])
export class Advogado extends SuperWithSoftDeleteEntity {
  @Column({ name: 'tenant_id', type: 'uuid' }) tenantId: string;
  @Column({ name: 'pessoa_id', nullable: true }) pessoaId: number | null; // vincula a Pessoa OU campos diretos
  @Column({ length: 200 }) nome: string;
  @Column({ length: 20 }) oab: string;
  @Column({ length: 120, nullable: true }) especialidade: string;
  @Column({ default: true }) ativo: boolean;
  @ManyToOne(() => Pessoa) @JoinColumn({ name: 'pessoa_id' }) pessoa?: Pessoa;
}

// juridico/entities/processo.entity.ts   (PK: SERIAL)
@Entity('processos')
@Index(['tenantId'])
@Index(['tenantId', 'numero'])
export class Processo extends SuperWithSoftDeleteEntity {
  @Column({ name: 'tenant_id', type: 'uuid' }) tenantId: string;
  @Column({ length: 30 }) numero: string;
  @Column({ name: 'tipo_acao', length: 120, nullable: true }) tipoAcao: string;
  @Column({ length: 60, nullable: true }) fase: string;
  @Column({ length: 60, nullable: true }) situacao: string;
  @Column({ name: 'advogado_id', nullable: true }) advogadoId: number | null;
  @Column({ name: 'parte_contraria', length: 200, nullable: true }) parteContraria: string;
  @Column({ name: 'valor_causa', type: 'numeric', precision: 14, scale: 2, nullable: true }) valorCausa: string;
  @Column({ name: 'data_distribuicao', type: 'date', nullable: true }) dataDistribuicao: Date | null;
  @Column({ name: 'foro_id', nullable: true }) foroId: number | null;
  @Column({ name: 'vara_id', nullable: true }) varaId: number | null;
  @Column({ length: 120, nullable: true }) comarca: string;
  @Column({ type: 'text', nullable: true }) observacoes: string;
  @ManyToOne(() => Advogado) @JoinColumn({ name: 'advogado_id' }) advogado?: Advogado;
}

// juridico/entities/prazo.entity.ts   (PK: SERIAL)
export enum PrazoStatus { PENDENTE='pendente', CUMPRIDO='cumprido', PERDIDO='perdido' }

@Entity('prazos')
@Index(['tenantId'])
@Index(['processoId'])
export class Prazo extends SuperWithSoftDeleteEntity {
  @Column({ name: 'tenant_id', type: 'uuid' }) tenantId: string;
  @Column({ name: 'processo_id' }) processoId: number;
  @Column({ length: 255 }) descricao: string;
  @Column({ name: 'data_prazo', type: 'date' }) dataPrazo: Date;
  @Column({ length: 80, nullable: true }) tipo: string;
  @Column({ name: 'responsavel_id', nullable: true }) responsavelId: number | null;
  @Column({ type: 'enum', enum: PrazoStatus, default: PrazoStatus.PENDENTE }) status: PrazoStatus;
  @ManyToOne(() => Processo) @JoinColumn({ name: 'processo_id' }) processo?: Processo;
}

// juridico/entities/audiencia.entity.ts   (PK: SERIAL)
@Entity('audiencias')
@Index(['tenantId'])
@Index(['processoId'])
export class Audiencia extends SuperWithSoftDeleteEntity {
  @Column({ name: 'tenant_id', type: 'uuid' }) tenantId: string;
  @Column({ name: 'processo_id' }) processoId: number;
  @Column({ name: 'data_hora', type: 'timestamptz' }) dataHora: Date;
  @Column({ length: 200, nullable: true }) local: string;
  @Column({ length: 80, nullable: true }) tipo: string;
  @Column({ length: 60, nullable: true }) status: string;
  @Column({ type: 'text', nullable: true }) observacoes: string;
  @ManyToOne(() => Processo) @JoinColumn({ name: 'processo_id' }) processo?: Processo;
}
```

### 3.3 Tabelas de configuração

```typescript
// tabelas/entities/foro.entity.ts   (PK: SERIAL) — por tenant
@Entity('foros')
export class Foro extends SuperWithSoftDeleteEntity {
  @Column({ name: 'tenant_id', type: 'uuid' }) tenantId: string;
  @Column({ length: 150 }) nome: string;
  @Column({ length: 120 }) cidade: string;
  @Column({ length: 2 }) estado: string;
}

// tabelas/entities/tipo-acao.entity.ts   (PK: SERIAL) — global (tenantId null) ou por tenant
@Entity('tipos_acao')
export class TipoAcao extends SuperWithSoftDeleteEntity {
  @Column({ name: 'tenant_id', type: 'uuid', nullable: true }) tenantId: string | null;
  @Column({ length: 150 }) nome: string;
  @Column({ type: 'text', nullable: true }) descricao: string;
}

// tabelas/entities/tipo-andamento.entity.ts   (PK: SERIAL) — global
@Entity('tipos_andamento')
export class TipoAndamento extends SuperEntity {
  @Column({ length: 150 }) nome: string;
}
```

### 3.4 Relacionamentos (resumo)

```
Tenant 1───N TenantModule          Tenant 1───N User          Profile 1───N Permission
Tenant 1───N TenantFeature         Tenant 1───N Profile       User N───1 Profile
Tenant 1───N Pessoa / Advogado / Processo / Prazo / Audiencia / Foro
Processo N───1 Advogado            Processo 1───N Prazo        Processo 1───N Audiencia
Processo N───1 Foro / Vara         Advogado N───1 Pessoa (opcional)
```

---

## 4. Autenticação e Autorização

> **Dependências a instalar no backend** (ainda não presentes no `package.json`):
> `@nestjs/jwt @nestjs/passport passport passport-jwt bcrypt` e dev `@types/passport-jwt @types/bcrypt`.
> `JWT_SECRET` e `JWT_EXPIRATION` já são citados como variáveis de ambiente nos requisitos.

### 4.1 JWT — payload

```typescript
interface JwtPayload {
  sub: string;          // userId (uuid)
  tenantId: string | null;  // null para Admin Master (tipo='master')
  userType: 'master' | 'admin' | 'operacional';
  modules: ModuleCode[];    // módulos macro contratados+ativos do tenant (snapshot no login)
  isController: boolean;
  iat: number;
  exp: number;
}
```

- **Access token**: curta duração (`JWT_EXPIRATION`, ex. 15min–1h). **Refresh token**: longa duração,
  emitido em `POST /api/v1/auth/login`, renovado em `POST /api/v1/auth/refresh`.
- `modules[]` é um snapshot para acelerar o `ModuleGuard`; a fonte de verdade continua sendo `tenant_modules`.
  Em caso de mudança de contrato, o token expira e o novo login reflete a alteração (ou invalidar via Redis).

### 4.2 Fluxo de login — validações obrigatórias (no `LoginUseCase`)

Ordem de checagem em `POST /api/v1/auth/login`:
1. Buscar `User` por email (dentro do tenant informado, ou globalmente para `master`), incluindo `senha_hash`
   (`repository.createQueryBuilder().addSelect('user.senhaHash')`).
2. `bcrypt.compare(senha, senhaHash)` — falha → 401 genérico ("Credenciais inválidas").
3. `user.isActive === true` — senão 403 ("Usuário inativo").
4. `dataExpiracao` — se `dataExpiracao < hoje` → 403 ("Acesso expirado em DD/MM/AAAA").
5. **Horário de acesso** — se `horarioAcesso` definido: validar dia da semana atual ∈ `diasSemana` **e**
   hora atual ∈ [`horaInicio`, `horaFim`]. Fora da janela → 403 com mensagem clara
   ("Acesso permitido apenas de seg a sex, 08:00–18:00"). Usar timezone do servidor/tenant (America/Sao_Paulo).
6. Se tipo ≠ master: carregar `tenant` e validar `status === 'ativo'` (senão 403 "Escritório suspenso").
7. Resolver `modules[]` a partir de `tenant_modules` (is_active=true). Emitir access + refresh token.

### 4.3 Cadeia de guards

```
APP_GUARD global:  JwtAuthGuard  (valida assinatura/exp do access token; respeita @Public())
                        │
        Por controller/rota, na ordem:
        TenantGuard        — garante tenantId no request; injeta em AsyncLocalStorage/req.user
                             para o filtro multi-tenant dos repositórios.
        ModuleGuard        — lê metadata de @RequireModule('juridico'); 403 se o módulo não está
                             em req.user.modules (ou não ativo em tenant_modules). Admin Master faz bypass
                             apenas nas rotas do painel master (@RequireModule ausente/adminMaster).
        PermissionGuard    — lê metadata de @RequirePermission('processo','create'); consulta Permission
                             do profile do usuário; 403 se a flag (can_view/create/edit/delete) for false.
                             isController pode ter bypass de permissões dentro do tenant (regra de negócio).
```

- **`@Public()`**: marca rotas abertas (login, refresh, health) — ignora `JwtAuthGuard`.
- **`@CurrentUser()`**: param decorator que extrai `req.user` (JwtPayload + dados carregados).

### 4.4 Decorators personalizados

```typescript
// @Public() — ignora autenticação
export const IS_PUBLIC_KEY = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

// @RequireModule('juridico') — exige módulo macro contratado
export const REQUIRE_MODULE_KEY = 'requireModule';
export const RequireModule = (code: ModuleCode) => SetMetadata(REQUIRE_MODULE_KEY, code);

// @RequirePermission('processo', 'create') — exige flag de permissão do recurso
export type PermissionAction = 'view' | 'create' | 'edit' | 'delete';
export const REQUIRE_PERMISSION_KEY = 'requirePermission';
export const RequirePermission = (resource: string, action: PermissionAction) =>
  SetMetadata(REQUIRE_PERMISSION_KEY, { resource, action });
```

Exemplo de uso no controller:

```typescript
@RequireModule(ModuleCode.JURIDICO)
@Controller({ path: 'processos', version: '1' })
export class ProcessosController {
  @Post()
  @RequirePermission('processo', 'create')
  create(@CurrentUser() user: JwtPayload, @Body() dto: CreateProcessoDto) { ... }
}
```

### 4.5 Isolamento multi-tenant (defesa em profundidade)

- O `tenant_id` de escrita/leitura **sempre** vem do `JwtPayload`, nunca do body/params do cliente.
- Padronizar um helper/base repository ou `AsyncLocalStorage` que injeta `where: { tenantId }` em todo
  `find`. Nunca confiar em `tenantId` enviado pelo frontend.
- Admin Master (`tenantId=null`) opera as rotas `admin-master/*` que recebem `:tenantId` explícito e são
  protegidas por `@RequireMaster()` (ou checagem `userType==='master'`).

---

## 5. Menu Dinâmico — Estratégia

### 5.1 Endpoint

`GET /api/v1/me/menu` (protegido por `JwtAuthGuard`). Monta o menu cruzando:
- Módulos macro ativos do tenant (`tenant_modules.is_active`),
- Funcionalidades ativas (`tenant_features.is_active`),
- Permissões do perfil (`permissions.can_view` por recurso),
- Tipo do usuário (`master` recebe o menu do painel Qualidata; demais recebem o menu operacional).

### 5.2 Estrutura do response

```typescript
interface MenuResponse {
  success: true;
  data: {
    userType: 'master' | 'admin' | 'operacional';
    items: MenuItem[];
  };
}

interface MenuItem {
  key: string;              // 'juridico'
  label: string;            // 'Jurídico'
  icon: string;             // nome do ícone TailAdmin
  path?: string;            // rota base opcional
  moduleCode?: ModuleCode;  // vínculo com módulo contratado
  children?: MenuSubItem[];
}

interface MenuSubItem {
  key: string;              // 'processos'
  label: string;            // 'Processos'
  path: string;             // '/juridico/processos'
  featureKey?: string;      // se depende de tenant_feature
  permissions: {            // flags para a UI esconder botões
    canView: boolean; canCreate: boolean; canEdit: boolean; canDelete: boolean;
  };
}
```

Exemplo (usuário operacional de escritório com Jurídico contratado):

```json
{
  "success": true,
  "data": {
    "userType": "operacional",
    "items": [
      { "key": "dashboard", "label": "Dashboard", "icon": "grid", "path": "/dashboard" },
      { "key": "juridico", "label": "Jurídico", "icon": "gavel", "moduleCode": "juridico",
        "children": [
          { "key": "processos", "label": "Processos", "path": "/juridico/processos",
            "permissions": { "canView": true, "canCreate": true, "canEdit": true, "canDelete": false } },
          { "key": "prazos", "label": "Prazos", "path": "/juridico/prazos",
            "permissions": { "canView": true, "canCreate": true, "canEdit": true, "canDelete": false } }
        ] }
    ]
  }
}
```

### 5.3 Consumo no frontend

- No login, `AuthContext` guarda token+user; após autenticar, chama `GET /me/menu` e guarda `menu` no contexto.
- `DynamicSidebar` renderiza `items`/`children` a partir do response — nunca hardcoda módulos.
- Componentes de página usam `permissions` do item para esconder botões (ex.: botão "Excluir" só se
  `canDelete`). Isso é **UX**; a autorização real permanece no backend (`PermissionGuard`).
- Cache leve no `sessionStorage`/Redis; invalidar no logout e ao trocar de perfil.

---

## 6. Estrutura do Frontend

Aproveitar a base TailAdmin já existente (`layout/`, `components/ui`, `components/form`, `context/`,
`services/api.ts`). Novas pastas em `/workspace/globaloffice/src/`:

```
/src/
  pages/
    auth/            — Login.tsx, ForgotPassword.tsx  (reaproveitar AuthPages existente)
    dashboard/       — Dashboard por perfil (master / admin / operacional)
    admin-master/    — Painel Qualidata: TenantsList, TenantForm, TenantModules (ativar módulos/features),
                       UsersGlobal, ActiveConnections
    cadastros/       — Pessoas (list/form c/ abas), Advogados, Usuarios, Perfis (matriz de permissões)
    juridico/        — Processos (list/form 5 abas), Prazos, Audiencias
    financeiro/      — (Fase 4) Receitas, Despesas, Contas, ...
    administrativo/  — (Fase 4) Agenda, Tarefas, Documentos, ...
    tabelas/         — (Fase 4) Foros, TiposAcao, TiposAndamento, ...
  components/
    layout/          — AppLayout, AppSidebar, AppHeader (JÁ EXISTEM — estender)
    ui/              — Button, Input, Table, Modal, Badge (base TailAdmin — reutilizar)
    menu/            — DynamicSidebar.tsx (consome /me/menu e alimenta AppSidebar)
    guards/          — ProtectedRoute.tsx, RequireModule.tsx, RequirePermission.tsx
  hooks/
    useAuth.ts       — acesso ao AuthContext (login, logout, user, token)
    usePermission.ts — helper canView/canCreate/canEdit/canDelete por recurso
    useTenant.ts     — dados do tenant atual (para Admin Master, tenant selecionado)
  services/
    api.ts           — apiClient axios (JÁ EXISTE — adicionar interceptors JWT + refresh + 401/403)
    auth.service.ts  — login, refresh, logout, me
    menu.service.ts  — getMenu()
    tenants.service.ts, users.service.ts, pessoas.service.ts, advogados.service.ts,
    processos.service.ts, prazos.service.ts  — um service por recurso
  context/
    AuthContext.tsx  — { token, user, permissions, modules, menu, login(), logout() }
    (SidebarContext, ThemeContext JÁ EXISTEM)
  types/
    auth.types.ts, tenant.types.ts, user.types.ts, pessoa.types.ts, processo.types.ts, menu.types.ts
```

### 6.1 apiClient (interceptors)

```typescript
// services/api.ts (estender o existente)
apiClient.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});
apiClient.interceptors.response.use(
  (r) => r,
  async (error) => {
    if (error.response?.status === 401) { /* tentar refresh, senão logout */ }
    if (error.response?.status === 403) { /* redirecionar p/ "sem acesso" */ }
    return Promise.reject(error);
  },
);
```

### 6.2 Guards de rota

```typescript
// <ProtectedRoute>  — exige usuário autenticado (senão /auth/login)
// <RequireModule code="juridico">  — só renderiza se modules inclui o code (senão /403)
// <RequirePermission resource="processo" action="create">  — esconde/bloqueia ação
```

### 6.3 Responsividade

TailAdmin já é responsivo (Tailwind). Garantir que tabelas usem scroll horizontal em mobile, formulários com
abas colapsem em accordion no mobile, e a sidebar use o comportamento off-canvas já presente no
`SidebarContext`. Atende Web/Tablet/Mobile sem app nativo.

---

## 7. Padrões e Convenções (API)

### 7.1 Envelope de resposta padrão

```typescript
interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
  pagination?: { page: number; limit: number; total: number; totalPages: number };
}
```

Implementar via **interceptor global** (`TransformInterceptor implements NestInterceptor`) para não repetir o
envelope em cada use-case; os use-cases retornam o payload puro e o interceptor embrulha em
`{ success: true, data }`.

### 7.2 Tratamento de erro

```typescript
interface ApiError {
  success: false;
  message: string;      // mensagem legível
  errors?: string[];    // lista de erros de validação (class-validator)
  statusCode?: number;
}
```

Implementar via **filtro global** (`HttpExceptionFilter implements ExceptionFilter`) que normaliza
`HttpException` (incl. erros do `ValidationPipe`) para o formato acima.

### 7.3 Paginação e filtros

- Paginação: query params `?page=1&limit=20` (default page=1, limit=20, max 100). DTO base `PaginationQueryDto`
  com `@IsInt @Min(1)` etc. Retorno preenche `pagination` no envelope.
- Filtros: query params nomeados por campo (`?situacao=ativo&advogadoId=3&numero=...`). Cada listagem tem um
  `FilterXDto` com `@IsOptional`. Nunca aceitar `tenantId` como filtro do cliente.
- Ordenação: `?sortBy=dataPrazo&order=asc`.

### 7.4 Naming

- Entidades/classes em **inglês** (`User`, `Tenant`, `Permission`) — exceto termos de domínio jurídico sem
  tradução natural que já vêm dos requisitos (`Pessoa`, `Advogado`, `Processo`, `Prazo`, `Audiencia`, `Foro`).
  Manter esses em português para fidelidade ao domínio e à documentação legada.
- Colunas físicas em **snake_case** (`tenant_id`, `data_prazo`) via `@Column({ name: ... })`.
- Propriedades TypeScript em **camelCase** (`tenantId`, `dataPrazo`).
- Rotas em kebab/plural: `/api/v1/tenants`, `/api/v1/tenant-modules`, `/api/v1/processos`.
- Enums de status em minúsculo (`'ativo'`, `'pendente'`).

---

## 8. Ordem de Implementação (MVP → Completo)

### Fase 1 — Fundação (PRIORIDADE #1 — controle de acesso e módulos)
1. **Backend infra comum**: `SuperUuidWithSoftDeleteEntity`, `TransformInterceptor`, `HttpExceptionFilter`,
   `PaginationQueryDto`, `ApiResponse<T>`. Registrar interceptor+filtro globais em `main.ts`.
2. **Backend `auth/`**: instalar deps JWT/bcrypt; `LoginUseCase` (com as 7 validações da §4.2),
   `RefreshUseCase`; `JwtAuthGuard` (global via `APP_GUARD`), `TenantGuard`, `ModuleGuard`, `PermissionGuard`;
   decorators `@Public`, `@CurrentUser`, `@RequireModule`, `@RequirePermission`, `@RequireMaster`.
3. **Backend `tenants/`**: CRUD de tenants (rotas master).
4. **Backend `tenant-modules/`**: ativar/desativar `TenantModule` e `TenantFeature` por tenant;
   `resolveEnabledModules(tenantId)`.
5. **Backend `users/`**: CRUD `User`, `Profile`, matriz `Permission`; hashing de senha; regras de
   `data_expiracao`/`horario_acesso`.
6. **Backend `menu/`**: `GET /me/menu` (composição §5).
7. **Frontend**: `AuthContext` + `useAuth`; `Login` page; interceptors no `api.ts`.
8. **Frontend**: `AppLayout` + `DynamicSidebar` consumindo `/me/menu`; guards de rota.
9. **Frontend `admin-master/`**: listagem de tenants + tela de ativação de módulos/features.

Critérios de aceitação cobertos nesta fase: login+JWT+redirect; 403 em módulo não contratado; bloqueio por
horário; botões escondidos por permissão; menu filtrado; menu master distinto.

### Fase 2 — Cadastros base
10. **Backend `cadastros/`**: `Pessoa` (abas Dados/Endereço/Contato/Financeiro), `Advogado`.
11. **Frontend**: CRUD Pessoas (form multi-abas), CRUD Advogados.

### Fase 3 — Módulo Jurídico core
12. **Backend `juridico/`**: `Processo`, `Prazo`, `Audiencia` + tabelas `Foro`/`TipoAcao`/`TipoAndamento`.
13. **Frontend `juridico/`**: listagem/filtros de Processos, formulário 5 abas, CRUD de Prazos, Audiências.

### Fase 4 — Módulos restantes
14. `financeiro/`, `administrativo/`, `tabelas/` (completo), `dashboard/` avançado, add-ons (WhatsApp, IA).

---

## 9. Migrations

- **Nunca** usar `synchronize: true` (já está `false` em `app.module.ts` e `data-source.ts`). Toda mudança de
  schema é uma migration explícita em `src/database/migrations/`.
- Scripts já disponíveis no `package.json` do backend:
  - `npm run migration:create --name=CreateTenantsTable` — cria migration vazia.
  - `npm run migration:generate -- src/database/migrations/CreateTenants` — gera a partir do diff das entities
    (usa `src/data-source.ts`).
  - `npm run migration:run` — aplica pendentes.
  - `npm run migration:revert` — desfaz a última.
  - `npm run migration:show` — lista status.
- **Ordem das migrations da Fase 1** (respeitar FKs):
  1. `tenants` → 2. `profiles` → 3. `permissions` → 4. `users` (FK profile) →
  5. `tenant_modules` → 6. `tenant_features`.
- Criar extensão UUID se necessário: `CREATE EXTENSION IF NOT EXISTS "uuid-ossp";` (ou usar `gen_random_uuid()`
  do `pgcrypto`) para as PKs UUID de `tenants`/`users`.
- Índices obrigatórios nas migrations: `tenant_id` em todas as tabelas operacionais; únicos:
  `tenants.cnpj`, `(users.tenant_id, users.email)`, `(tenant_modules.tenant_id, module_code)`,
  `(tenant_features.tenant_id, module_code, feature_key)`, `(permissions.profile_id, module_code)`.
- Colunas de timestamp seguem o padrão do projeto: `created_at`/`updated_at`/`deleted_at` `timestamptz`.
- **Seed inicial** (migration ou script): 1 tenant "Qualidata", 1 usuário Admin Master
  (`tipo='master'`, `tenant_id=null`), perfis base. Documentar credenciais de bootstrap fora do repositório.

---

## Business Rules — Implementação

| Regra | Onde | Lógica |
|-------|------|--------|
| Módulo não contratado → 403 | `ModuleGuard` + `@RequireModule` | Compara `req.user.modules` × `tenant_modules.is_active` |
| Funcionalidade específica por cliente | `menu/` + checagem opcional em guard | `tenant_features.is_active` por `featureKey` |
| Permissão por ação (view/create/edit/delete) | `PermissionGuard` + `@RequirePermission` | Consulta `permissions` do `profile` |
| Restrição de horário de acesso | `LoginUseCase` (§4.2 passo 5) | Valida dia+hora × `horario_acesso` jsonb |
| Data de expiração | `LoginUseCase` (§4.2 passo 4) | `dataExpiracao < hoje` → 403 |
| Isolamento multi-tenant | Repositórios/base repo | `where tenant_id = jwt.tenantId` sempre |
| Admin Master vê menu próprio | `menu/` | Ramo `userType==='master'` retorna menu Qualidata |
| Controller (privilégio elevado) | `PermissionGuard` | `isController` pode dar bypass dentro do tenant |
| Senha nunca retornada | `User.senhaHash` `select:false` + response DTO | Excluir de toda serialização |

---

## Data Flow (exemplo: criar Processo)

```
[Usuário clica "Salvar Processo"]
        │
        ▼
[ProcessoForm.tsx] ──► processos.service.create(dto)
        │                     │ POST /api/v1/processos  (Bearer JWT)
        │                     ▼
        │            JwtAuthGuard → TenantGuard → ModuleGuard('juridico') → PermissionGuard('processo','create')
        │                     │
        │                     ▼
        │            ProcessosController.create(@CurrentUser, dto)
        │                     ▼
        │            CreateProcessoUseCaseImpl.execute(dto, tenantId)
        │                     │  (injeta tenant_id do JWT, valida regras)
        │                     ▼
        │            Repository<Processo>.save(...)  ──►  PostgreSQL
        │                     ▼
        │            TransformInterceptor → { success: true, data: processo }
        ▼                     │
[Atualiza lista/UI] ◄─────────┘
```

---

## Implementation Checklist

### Backend — Fase 1
- [ ] Instalar `@nestjs/jwt @nestjs/passport passport passport-jwt bcrypt` (+ @types)
- [ ] Criar `SuperUuidWithSoftDeleteEntity`, `TransformInterceptor`, `HttpExceptionFilter`, `PaginationQueryDto`
- [ ] Registrar interceptor + filtro globais em `main.ts`
- [ ] `auth/`: LoginUseCase (7 validações), RefreshUseCase, 4 guards, 5 decorators
- [ ] `tenants/`: entity + CRUD use-cases + controller + module (rotas master)
- [ ] `tenant-modules/`: TenantModule + TenantFeature + use-cases + controller
- [ ] `users/`: User + Profile + Permission + CRUD + matriz de permissões
- [ ] `menu/`: GET /me/menu
- [ ] Registrar todos os módulos em `app.module.ts`
- [ ] Migrations (ordem §9) + seed Admin Master

### Frontend — Fase 1
- [ ] `AuthContext` + `useAuth` + `usePermission`
- [ ] Interceptors JWT/refresh em `services/api.ts`
- [ ] `auth.service`, `menu.service`, `tenants.service`, `users.service`
- [ ] `Login` page + fluxo de redirect
- [ ] `DynamicSidebar` (consome /me/menu) integrado ao `AppSidebar`
- [ ] Guards de rota `ProtectedRoute`, `RequireModule`, `RequirePermission`
- [ ] `admin-master/`: TenantsList + ativação de módulos/features

### Fases 2–3
- [ ] Backend `cadastros/` (Pessoa, Advogado) + Frontend CRUDs
- [ ] Backend `juridico/` (Processo, Prazo, Audiencia) + tabelas Foro/TipoAcao/TipoAndamento
- [ ] Frontend Jurídico (listagem/filtros/form 5 abas)

### Testes
- [ ] Unit tests dos use-cases (padrão `*.use-case.spec.ts` já existe no hello-world)
- [ ] Testes dos guards (ModuleGuard, PermissionGuard, login com horário/expiração)
- [ ] E2E dos critérios de aceitação (403 módulo, bloqueio horário, botão oculto por permissão)

---

## Notas para o Desenvolvedor

- **Segurança primeiro**: a Fase 1 é a fundação. Nenhuma entidade operacional deve ser exposta sem passar pela
  cadeia de guards e pelo filtro multi-tenant. `tenant_id` nunca vem do cliente.
- **`senhaHash` com `select: false`**: garantir `addSelect` explícito só no login; jamais serializar no response.
- **Snapshot de `modules[]` no JWT**: aceitável para performance, mas a fonte de verdade é `tenant_modules`.
  Se o contrato mudar durante uma sessão, considere invalidação via Redis (já disponível) ou aguardar expiração.
- **UUID vs SERIAL**: seguir a DECISÃO da §3 (UUID em `Tenant`/`User`, SERIAL herdado nas operacionais). Manter
  consistência — não misturar sem necessidade.
- **Datas**: usar `timestamptz` e um timezone único (America/Sao_Paulo) para a validação de horário de acesso,
  evitando divergência entre servidor e cliente.
- **Redis**: opcional na Fase 1, recomendado para cache de menu/permissões e blacklist de refresh tokens.
- **Não** reimplementar componentes que o TailAdmin já fornece (`ui/`, `form/`, `AppLayout`, `SidebarContext`);
  estendê-los.
- **`Permission.moduleCode` (recurso, string, 37+)** ≠ **`TenantModule.moduleCode` (macro, enum, 5)** — não
  confundir os dois conceitos.
```
