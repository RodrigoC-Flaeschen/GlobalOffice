# Um banco de dados para cada cliente

Antes todos os clientes ficavam no mesmo banco, separados pela coluna `tenant_id`
(mais o RLS do PostgreSQL). Agora **cada cliente tem o próprio banco de dados**, e a coluna
`tenant_id` e o RLS saíram das tabelas de negócio, de login e dos catálogos (migrations 142
a 144).

## Como fica

| Banco | O que guarda |
|---|---|
| **Central** (`globaloffice`) | Cadastro dos clientes (`tenants`), módulos contratados (`tenant_modules`, `tenant_features`), configurações gerais (`sistema_configs`), índices de correção e todos os dados da própria Qualidata (cadastro de pessoas, contratos etc.). |
| **Cliente** (`GlobalOffice_001`, `GlobalOffice_002`...) | Todos os dados do cliente: usuários, perfis, pessoas, agenda, financeiro, jurídico, cobrança, WhatsApp... Também recebe uma cópia do próprio cadastro (`tenants`) e dos módulos contratados, só para manter as ligações entre tabelas. |

Decisões tomadas:

1. **Todo banco de cliente nasce com a estrutura completa** (todas as migrations), mesmo que o
   cliente tenha contratado só um módulo. Os módulos conversam entre si (o Financeiro usa o
   cadastro de pessoas, o Jurídico usa a agenda etc.) e contratar um módulo novo depois vira
   apenas ligar a marcação, sem mexer na estrutura do banco. **Quem bloqueia o que não foi
   contratado continua sendo a checagem de módulos** (`@RequireModule` + menu), que lê sempre
   o banco central.
2. **A Qualidata continua no banco central.** Ela é quem cadastra os clientes.
3. **O isolamento é o banco separado.** As tabelas não têm mais `tenant_id` nem RLS, a não
   ser o cadastro central de módulos contratados (`tenant_modules`, `tenant_features`). O
   cliente vem do token e escolhe o banco; nada no corpo da requisição muda isso.
   Catálogos com itens globais (`eventos`, `tabelas_itens`) marcam esses itens com
   `global = true`: a Qualidata mantém no central e o sistema copia para cada cliente.
4. **Não existe mais o modo "banco único".** Dado de cliente nunca é lido nem gravado no
   banco central: se um cliente ainda não tiver banco próprio, a API recusa o acesso com a
   mensagem "O banco de dados deste cliente ainda não foi criado" até o comando
   `node dist/scripts/bancos-clientes.js` criar o banco dele.

## Nome dos bancos

O banco de cada cliente se chama **`GlobalOffice_` + um número sequencial com 3 dígitos**:
o primeiro banco de cliente criado é `GlobalOffice_001`, o segundo `GlobalOffice_002` e assim
por diante (passando de 999, o número só cresce: `GlobalOffice_1000`). A numeração é própria
dos bancos (sequência `tenant_db_numero_seq` no banco central), começa em 1 e nunca volta
atrás, então o nome do banco de um cliente não muda. O número de cada cliente fica gravado em
`tenants.db_name`. Se a criação de um banco falhar no meio, aquele número é pulado.

Na homologação, `zerar-clientes.sh` volta a numeração para 001.

Como o nome tem letras maiúsculas, no SQL ele precisa ir entre aspas duplas, por exemplo
`DROP DATABASE "GlobalOffice_009"`. No DBeaver/pgAdmin e no `pg_dump -d GlobalOffice_009`
não precisa de nada especial.

Bancos criados antes desse padrão (`go_<id interno>`) são renomeados automaticamente pelo
comando de atualização (`bancos-clientes`, abaixo). Para renomear, o PostgreSQL exige que
ninguém esteja usando o banco: o comando derruba as conexões abertas nele e a API reconecta
sozinha. Se o renomear falhar, pare a API e rode o comando de novo.

## Cadastro de um cliente novo

Quando o perfil master cadastra um cliente (Cadastro de Pessoas + Contrato, ou a tela de
Clientes) e informa os módulos contratados, o sistema:

1. grava o cliente e os módulos no banco central;
2. cria o banco `GlobalOffice_<próximo número>` e aplica a estrutura (migrations);
3. libera o acesso do usuário restrito da aplicação a esse banco (para o RLS valer);
4. copia o cadastro do cliente, os módulos contratados e os catálogos gerais (feriados e tabelas
   fiscais);
5. cria o usuário `gerente` (senha inicial `123456`) **dentro do banco do cliente**;
6. marca no banco central qual é o banco do cliente (`tenants.db_name`).

A partir daí toda requisição de um usuário desse cliente vai para o banco dele.

## Como cada requisição encontra o banco certo

- O token de acesso (JWT) traz o cliente. Antes de qualquer guard, um middleware abre o
  "contexto do cliente".
- Cada vez que o sistema pega uma conexão com o PostgreSQL, ele olha esse contexto e escolhe o
  banco: o do cliente, ou o central (Qualidata, login, rotinas agendadas).
- Consultas que precisam do cadastro central (módulos contratados, configuração do menu,
  índices de correção, SMTP da Qualidata) são feitas explicitamente no banco central.
- O login procura o cliente pelo CNPJ no banco central e o usuário no banco do cliente. Os
  tokens de renovação de sessão e de troca de senha levam o cliente no começo, para o sistema
  saber em qual banco procurar.

## Atualização dos bancos dos clientes

O comando abaixo aplica as migrations novas em todos os bancos de clientes (e cria um banco
vazio para um cliente que, por algum motivo, ficou sem). Deve rodar **a cada atualização do
sistema**, depois das migrations do banco central:

```bash
cd backend && npm run build && node dist/scripts/bancos-clientes.js
```

Os dados dos clientes que antes ficavam no banco central já foram migrados para os bancos
deles e apagados do central (com backup feito pelo `atualizar.bat`).

Na homologação (Docker) isso já roda sozinho a cada `docker compose up`.

## Permissões no PostgreSQL

São três usuários no PostgreSQL, cada um com o mínimo que precisa:

| Usuário | Para quê | O que pode |
|---|---|---|
| `globaloffice_app` | O dia a dia da API | Ler e gravar dados. Não altera estrutura. |
| `globaloffice_provisionador` | Criar o banco de um cliente novo | Só `CREATEDB`: cria o banco, monta a estrutura nele e grava `db_name` no cadastro central. Não é superusuário. |
| dono (`globaloffice_owner` na homologação) | Migrations e a rotina `bancos-clientes` | Tudo. Nunca é usado pela API. |

A API recebe o provisionador em `TENANT_DB_ADMIN_USER` / `TENANT_DB_ADMIN_PASSWORD`
(script de criação: `backend/scripts/rls/create-provisioner-role.sql`).
