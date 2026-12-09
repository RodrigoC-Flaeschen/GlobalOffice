# Homologação local do Global Office

Ambiente completo no seu computador: banco PostgreSQL, API, sistema e clientes de teste.

## 1. Instalar (uma vez)

- **Docker Desktop**: https://www.docker.com/products/docker-desktop/ (Windows ou Mac).
  No Windows, aceite ativar o WSL 2 quando ele pedir e reinicie.
- **Git**: https://git-scm.com/downloads (ou GitHub Desktop: https://desktop.github.com/).

## 2. Baixar o código

```bash
git clone https://github.com/RodrigoC-Flaeschen/GlobalOffice.git
cd GlobalOffice
```

## 3. Subir o ambiente

```bash
docker compose up -d --build
```

A primeira vez leva de 5 a 10 minutos. Depois abra:

| O quê | Endereço |
|---|---|
| **Sistema** | http://localhost:8080 |
| Documentação da API (Swagger) | http://localhost:3000/api/docs |
| Banco (DBeaver, pgAdmin…) | `localhost:5433`, banco `globaloffice`, usuário `globaloffice_owner`, senha `owner-homologacao` |

Na homologação o login **não pede o reCAPTCHA** ("não sou um robô"), para facilitar os testes.

## 4. Logins de teste

Senha de todos: **`Teste@123`**

| Cliente (CNPJ no login) | Usuário | Módulos contratados | Para testar |
|---|---|---|---|
| Qualidata Informática — `26.481.887/0001-70` | `homologacao` | Administração Master | Cadastro de clientes, liberar módulos |
| Escritório Demo Completo — `11.222.333/0001-81` | `gerente` | Administrativo, Financeiro, Jurídico | Tudo, e a conversa entre os módulos |
| Escritório Demo Completo — `11.222.333/0001-81` | `operador` | (mesmos, conforme perfil) | Permissões de perfil de operador |
| Empresa Demo Financeiro — `22.333.444/0001-90` | `gerente` | Só Financeiro | Não pode ver Administrativo nem Jurídico |
| Advocacia Demo Jurídico — `33.444.555/0001-09` | `gerente` | Administrativo + Jurídico | Não pode ver Financeiro |
| Cliente Demo Suspenso — `44.555.666/0001-27` | `gerente` | — | O login deve ser recusado |

Os clientes Demo Completo e Demo Financeiro já vêm com algumas pessoas, receitas e despesas de exemplo.
Os dados reais de clientes que existem nas migrations (Rodrigo, Eduardo, etc.) também aparecem,
mas sem senha conhecida.

## 5. Atualizar para a versão mais nova

```bash
git pull
docker compose up -d --build
```

As migrations novas rodam sozinhas a cada `up`.

## 6. Parar, recomeçar do zero

```bash
docker compose down        # para; os dados ficam guardados
docker compose down -v     # para e APAGA o banco e os arquivos enviados (volta ao estado inicial)
```

## 7. Rodar os testes automáticos de navegador (opcional)

Com o ambiente no ar e o Node.js 22 instalado (https://nodejs.org):

```bash
cd e2e
npm ci
npx playwright install chromium
npm test              # roda tudo, sem abrir janela
npm run test:headed   # abre o navegador e você assiste
npm run report        # abre o relatório com prints de cada falha
```

## Problemas comuns

- **"port is already allocated"**: outra coisa usa a porta 8080, 3000 ou 5433. Troque, por exemplo:
  `WEB_PORT=8081 docker compose up -d` (variáveis `WEB_PORT`, `API_PORT`, `DB_PORT`).
- **Tela de login não entra**: confira o CNPJ do cliente na tabela acima e veja os logs com
  `docker compose logs api --tail=50`.
- **Ver se tudo está de pé**: `docker compose ps` (o `migrate` aparece como "Exited (0)", isso é normal).
