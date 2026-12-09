# Security Review — GlobalOffice Fase 1 (v2 pós-correções)

- **Data da revisão**: 2026-07-18
- **Arquivos re-verificados**: `create-user.dto.ts`, `update-user.dto.ts`, `reset-password.dto.ts`, `users.service.ts`, `users.controller.ts`, `profiles.controller.ts`, `auth.module.ts`, `jwt.strategy.ts`, `auth.service.ts`, `guards/module.guard.ts`, `guards/permission.guard.ts`, `main.ts`, `refresh-token.entity.ts`
- **Regras consultadas**: `how-authentication-works.md`, `how-to-use-data-validation-api-backend.md`, `how-to-create-api-backend.md`
- **Status v1 → v2**: Critical 2 → **0** | High 3 → **2** | Medium 3 → 2

## Veredicto: APPROVED (com ressalvas)

Motivo: as **2 vulnerabilidades CRÍTICAS** (C1 escalonamento a `master` e C2 `JWT_SECRET` hardcoded) estão **corrigidas**, e os 5 pontos de correção solicitados foram implementados. Não há mais criticais e há 2 highs remanescentes (< 3), portanto não é REJECTED pelos critérios do projeto. Ainda assim, restam **2 vulnerabilidades ALTAS** de controle de acesso/sessão que devem ser tratadas antes de produção — ver ressalvas abaixo.

---

## Vulnerabilidades Críticas ainda presentes 🔴

Nenhuma. C1 e C2 foram corrigidas (detalhes em "Issues Resolvidas").

---

## Vulnerabilidades Altas ainda presentes 🟠

### H1 (residual). Guards de permissão existem e estão registrados, mas NÃO são aplicados aos endpoints de usuários/perfis → `operacional` mantém controle de acesso indevido
- **Categoria**: 4.2 AuthZ (Broken Access Control)
- **Arquivos**: `backend/src/modules/users/users.controller.ts` (`GET /users`, `PATCH /users/:id`, `DELETE /users/:id`, `POST /users/:id/reset-password`), `backend/src/modules/users/profiles.controller.ts` (todos, incl. `PUT /profiles/:id/permissions`)
- **Confiança**: HIGH
- **Estado**: `ModuleGuard` e `PermissionGuard` agora existem como `CanActivate` e estão em `APP_GUARD` (`auth.module.ts:44-59`) — o critério 3 solicitado foi atendido. Porém **nenhum decorator `@RequirePermission(...)`/`@RequireModule(...)` foi aplicado** nos controllers de `users`/`profiles`. Com metadados ausentes, os guards retornam `true` (`permission.guard.ts:25`, `module.guard.ts:25`) e não bloqueiam nada. `createUser` ganhou uma checagem de papel no serviço (`users.service.ts:60`), mas `update`, `delete`, `reset-password`, e todo o `ProfilesController` seguem sem checagem de papel.
- **Exploitability**: Um usuário `operacional` autenticado, dentro do próprio tenant, chama `POST /api/v1/users/<admin_id>/reset-password` com `{ "password": "NovaSenha123" }` (passa `findOneUser` pois é mesmo tenant, sem checagem de papel em `resetPassword`, `users.service.ts:117`), redefine a senha do `admin` e assume a conta → escalonamento de privilégio dentro do tenant. Também pode `DELETE` usuários e reescrever a matriz de permissões via `PUT /profiles/:id/permissions`.
- **Defeito funcional adicional**: mesmo que os decorators fossem aplicados, `PermissionGuard` lê `user.perfilId` (`permission.guard.ts:33,37`), mas o `JwtPayload` (`interfaces/jwt-payload.interface.ts`) e o token emitido (`auth.service.ts:85-93`) **não incluem `perfilId`**. O guard lançaria sempre "Perfil de acesso não configurado" (fail-closed), tornando o sistema de permissões inoperante.
- **Regra violada**: `backend/rules/how-authentication-works.md` (§ Best Practices — enforcement de permissões via guards).
- **Fix**:
  ```typescript
  // 1) Incluir perfilId no payload do JWT (auth.service.ts) e no JwtPayload.
  // 2) Aplicar decorators nos handlers:
  @Post(':id/reset-password')
  @RequirePermission('users', 'edit')      // + regra: impedir reset de papel >= admin por operacional
  resetPassword(...) { ... }
  // 3) Reforço no serviço: bloquear operacional em update/delete/reset e impedir alvo de papel superior.
  if (currentUser.userType === UserType.OPERACIONAL) throw new ForbiddenException();
  ```

### H3 (inalterada). Refresh token em texto puro, sem rotação, TTL de 30 dias
- **Categoria**: 4.3 Cripto / 4.2 Gestão de sessão
- **Arquivos**: `backend/src/modules/auth/entities/refresh-token.entity.ts:13-14` (coluna `token` armazenada em claro), `backend/src/modules/auth/auth.service.ts:98-101` (save em claro), `:116-145` (`refresh()` reemite apenas o access token, sem rotacionar), `:146-148` (`logout` remove só o token informado)
- **Confiança**: HIGH
- **Estado**: Não estava na lista de correções solicitadas e permanece igual à v1. Token de 64 bytes (boa entropia) porém salvo sem hash; vazamento da tabela `refresh_tokens` permite reuso por 30 dias; ausência de rotação impede detecção de reuso.
- **Regra violada**: requisito de sessão da Fase 1; `how-authentication-works.md` (boas práticas de sessão).
- **Fix**: armazenar `sha256(token)`; rotacionar em cada `refresh` (invalidar anterior, detectar reuso); reduzir TTL (ex.: 7 dias).

---

## Issues Resolvidas ✅

### ✅ C1 — Mass assignment `tipo: master` (CORRIGIDA)
- `create-user.dto.ts:20,57-59`: `tipo` agora valida com `@IsEnum(ALLOWED_USER_TYPES)`, onde `ALLOWED_USER_TYPES` contém apenas `ADMIN` e `OPERACIONAL`. O valor `'master'` é **rejeitado na validação**.
- `users.service.ts:58-98` (`createUser`): (a) `operacional` é bloqueado (`ForbiddenException`); (b) não-master tem `tipo` forçado a `OPERACIONAL` e `isController` forçado a `false` (defense-in-depth, `:74-80`); (c) `tipo`/`isController`/`targetTenantId` são desestruturados para fora de `...rest` (`:87`), eliminando o mass assignment; (d) `targetTenantId` só é honrado para `master`.
- `update-user.dto.ts:8`: usa `OmitType(CreateUserDto, ['senha','tipo'])` — mudança de papel via `PATCH` bloqueada; `updateUser` também remove `isController` (`users.service.ts:104`). Vetor de auto-elevação fechado.

### ✅ C2 — JWT_SECRET hardcoded (CORRIGIDA)
- `auth.module.ts:28`: `cs.getOrThrow<string>('JWT_SECRET')` — sem fallback.
- `jwt.strategy.ts:13`: `configService.getOrThrow<string>('JWT_SECRET')` — sem fallback.
- Assinatura e verificação usam o mesmo segredo obrigatório; boot falha se ausente. Segredo público `'default-secret'` removido.

### ✅ H2 — reset-password sem DTO (DTO CORRIGIDO; ver ressalva de authz em H1)
- `reset-password.dto.ts` existe com `@IsString() @IsNotEmpty() @MinLength(8)`.
- `users.controller.ts:48-57` usa `@Body() dto: ResetPasswordDto`; com o `ValidationPipe` global (whitelist/forbidNonWhitelisted), senha vazia/não-string/campos extras são rejeitados.
- **Ressalva**: a política de senha foi atendida, mas a **autorização** do reset (impedir `operacional` de resetar `admin`) permanece pendente — coberta por H1.

### ✅ H1 (parcial) — Guards implementados e registrados
- `module.guard.ts` e `permission.guard.ts` agora são `implements CanActivate` e estão registrados em `APP_GUARD` (`auth.module.ts:52-59`). O critério "existir como CanActivate e estar registrados" foi cumprido. **Pendente**: aplicar os decorators nos controllers e incluir `perfilId` no JWT (ver H1 residual acima).

### ✅ CORS restrito (M1 CORRIGIDA)
- `main.ts:37-41`: `app.enableCors({ origin: configService.get('FRONTEND_URL', 'http://localhost:5173'), credentials: true })`. Origem `*` removida; origem confiável configurável por ambiente.

---

## Médias remanescentes (contexto) 🟡
- **M2** — Tokens (access + refresh) em `localStorage` no frontend: inalterada; risco de exfiltração via XSS. Recomenda-se refresh em cookie `HttpOnly`/`Secure`/`SameSite` + CSP.
- **M3** — Mensagens de janela de acesso vazam política de horário pós-login: inalterada; impacto baixo.

---

## Remediação prioritária
1. **[HIGH]** H1 residual — aplicar `@RequirePermission`/`@RequireModule` nos handlers de `UsersController`/`ProfilesController`, incluir `perfilId` no `JwtPayload`/token, e reforçar checagem de papel em `update`/`delete`/`reset-password` (bloquear `operacional`; impedir alvo de papel superior).
2. **[HIGH]** H3 — hash + rotação + TTL reduzido do refresh token.
3. **[MEDIUM]** M2/M3 — mover refresh token para cookie HttpOnly + CSP; mensagens genéricas de janela de acesso.

## Fora de escopo (excluído intencionalmente)
- CVEs de dependências (SCA); rate limiting/DoS (I1 da v1); race conditions teóricas.

## Conclusão
As duas falhas críticas que motivaram o REJECTED da v1 foram efetivamente corrigidas: não há mais escalonamento a `master` via mass assignment (DTO + serviço) nem `JWT_SECRET` com fallback público. CORS foi restrito e o `ResetPasswordDto` com política de senha foi criado. Restam 2 highs: (H1) os guards de permissão existem e estão registrados, porém não estão "ligados" aos endpoints (decorators ausentes + `perfilId` ausente no token), deixando `operacional` capaz de resetar senha de `admin` e reescrever permissões dentro do tenant; e (H3) o refresh token continua em texto puro sem rotação. Recomenda-se APPROVED condicional: liberar somente após ligar os guards aos endpoints e endurecer a sessão.
