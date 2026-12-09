## O que muda

<!-- Resumo em linguagem simples. -->

Resolve #

## Como testar na homologação

<!-- Passo a passo, com qual cliente de teste entrar (ver HOMOLOGACAO.md). -->
1.

## Checklist

- [ ] Toda consulta nova filtra pelo cliente logado (`tenantIdOf(user)`)
- [ ] Rotas novas declaram o módulo (`@RequireModule`) — o teste `module-coverage` cobra isso
- [ ] Testes novos ou ajustados (unitário / integração / E2E)
- [ ] Migration nova é reversível (`down`) e não quebra dados existentes
- [ ] Testado localmente com `docker compose up`
