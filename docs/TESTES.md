# Estratégia de testes

| Camada | Onde | Ferramenta | Roda no CI | O que cobre |
|---|---|---|---|---|
| Unitário | `backend/src/**/*.spec.ts` | Jest | Sim, bloqueia | Regras isoladas, guards, helpers, cobertura de `@RequireModule` |
| Integração | `backend/test/*.e2e-spec.ts` | Jest + Supertest + PostgreSQL real | Sim, bloqueia | Isolamento entre clientes, 403 por módulo, RLS com usuário restrito |
| E2E (navegador) | `e2e/tests/*.spec.ts` | Playwright | Sim, bloqueia | Login, menu por módulo, navegação, bloqueio/isolamento visto pela API |
| Tipos/lint | frontend e backend | tsc / ESLint | Sim, informativo | Dívida antiga; não aumentar |

## Agente de testes

`.github/workflows/agente-testes.yml`: quando o CI termina num Pull Request, o Claude lê os
resultados e o diff e comenta no PR, em português: o que falhou e por quê, quais testes
faltam para a mudança e um veredito (✅ / ⚠️ / ❌). Para pedir que ele corrija, comente
`@claude corrija os testes` no PR.

## Dados de teste

`backend/scripts/homologacao/seed-homologacao.sql` (carregado pelo `docker compose`).
Os testes E2E dependem deles: se mudar o seed, atualize `e2e/tests/dados-teste.ts`.

## Rodar localmente

```bash
# Unitários
cd backend && npm test

# Integração (com o docker compose de pé, o banco fica em localhost:5433)
E2E_POSTGRES_DB=globaloffice POSTGRES_HOST=localhost POSTGRES_PORT=5433 \
POSTGRES_USER=globaloffice_owner POSTGRES_PASSWORD=owner-homologacao \
E2E_APP_DB_USER=globaloffice_app E2E_APP_DB_PASSWORD=app-homologacao \
JWT_SECRET=qualquer-coisa-com-32-caracteres-ou-mais \
npm run test:e2e:tenancy

# E2E
cd e2e && npm ci && npx playwright install chromium && npm test
```

## Como escrever um teste novo de tela

1. Use `loginPelaTela(page, 'completo')` de `e2e/tests/helpers.ts`.
2. Prefira localizar por texto visível ou placeholder (`getByText`, `getByPlaceholder`, `getByRole`).
3. Cada critério de aceite da issue vira pelo menos um `test(...)`.

## Chave do Claude no GitHub

O Claude programador (`.github/workflows/claude.yml`) e o Agente de testes
(`.github/workflows/agente-testes.yml`) precisam de UM destes segredos em
**Settings → Secrets and variables → Actions**:

| Segredo | Quando usar | Como obter |
|---|---|---|
| `CLAUDE_CODE_OAUTH_TOKEN` | Usa a sua assinatura Claude (Pro/Max/Team) | `claude setup-token` no terminal |
| `ANTHROPIC_API_KEY` | Cobra por uso na API | https://platform.claude.com |

Sem o segredo, o CI continua rodando normalmente; só o Claude e o agente de testes falham.
