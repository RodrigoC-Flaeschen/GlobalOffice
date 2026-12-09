# Global Office

Sistema de gestão online multi-cliente da **Qualidata Informática**, com os módulos
**Administrativo**, **Financeiro** e **Jurídico** (contratáveis juntos ou separados e
integrados entre si), além de Cadastros, Tabelas, WhatsApp, IA e robôs de captura.

| Pasta | O quê |
|---|---|
| [`backend/`](backend) | API (NestJS + PostgreSQL) |
| [`globaloffice/`](globaloffice) | Sistema web (React + Vite) |
| [`site/`](site) | Site institucional (Next.js) |
| [`e2e/`](e2e) | Testes automáticos de navegador (Playwright) |
| [`docs/`](docs) | Documentação |

## Começo rápido

```bash
docker compose up -d --build
# abra http://localhost:8080 — logins de teste em HOMOLOGACAO.md (senha Teste@123)
```

## Guias

- [HOMOLOGACAO.md](HOMOLOGACAO.md): subir o ambiente de testes no seu computador e os logins de teste
- [docs/COMO-DEMANDAR.md](docs/COMO-DEMANDAR.md): como pedir funcionalidades e correções (Issues + Claude)
- [docs/TESTES.md](docs/TESTES.md): testes automáticos, CI e agente de testes
- [docs/RESUMO-DO-SISTEMA.md](docs/RESUMO-DO-SISTEMA.md): visão geral das telas e módulos
- [docs/ISOLAMENTO-POR-CLIENTE.md](docs/ISOLAMENTO-POR-CLIENTE.md): segurança multi-cliente e bloqueio por módulo
- [CLAUDE.md](CLAUDE.md): regras de desenvolvimento seguidas pelo Claude
