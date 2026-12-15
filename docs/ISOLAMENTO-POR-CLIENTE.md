# Global Office — isolamento por cliente e bloqueio de módulos não contratados

> **Histórico.** Este documento descreve o isolamento da época do banco único. Hoje cada
> cliente tem o próprio banco e as colunas `tenant_id` e o RLS saíram das tabelas de
> negócio, de login e dos catálogos. Veja `docs/BANCO-POR-CLIENTE.md`. A parte de módulos
> contratados continua valendo.

Entrega: `globaloffice-codigo-fonte-isolamento.tar.gz` (código completo) e
`isolamento-tenant-modulos.patch` (só as mudanças; aplicar com `patch -p1` na raiz do
código original). Somente o backend (NestJS) mudou; o frontend não precisa de alteração.

## O que estava errado

1. **Clientes enxergavam dados uns dos outros.** O banco usava `tenant_id NULL` para três
   coisas ao mesmo tempo: dados da Qualidata, clientes criados pelo fluxo
   *Cadastro de Pessoas + Contrato* (o usuário "gerente" era criado com `tenant_id NULL`)
   e catálogos globais. Além disso, o TypeORM **ignora** `where: { tenantId: null }`, então
   um usuário sem tenant recebia, por exemplo, as receitas, despesas e cadastros de
   **todos** os clientes.
2. **Módulos não contratados liberados.** O `ModuleGuard` existia, mas nenhuma rota usava
   `@RequireModule`, então qualquer cliente acessava o Financeiro, o Administrativo etc.
   pela API.
3. **Outras falhas encontradas no caminho:**
   - `PUT` com `tenantId` ou `id` no corpo conseguia mover um registro para outro cliente
     ou sobrescrever o registro de outro cliente;
   - `sistema-config` (menu de todos os clientes) aceitava escrita de qualquer usuário: o
     guard estava aplicado sem o metadado `@RequireMaster()`;
   - contrato, módulos exclusivos, estatísticas de módulos, boas-vindas e atualização de
     índices não eram restritos à Qualidata;
   - criação de ocorrência/documento em tarefa de outro cliente, vínculo a grupo e perfil
     de outro cliente, e leitura do nome de coordenador e escritório de outro cliente.

## O que mudou

### 1. Cliente obrigatório no banco (migrations 133 a 135)

- **A Qualidata virou um tenant como os outros** (o do CNPJ 26.481.887/0001-70, que já
  existia). Os dados dela que estavam com `NULL` passam a usar esse tenant.
- **Cada cliente do Cadastro de Pessoas ganha um tenant próprio.** Isso vale para os que
  já existem (a migration faz isso) e para os novos (ao cadastrar a pessoa com CPF/CNPJ
  ou salvar o contrato). A ligação fica em `tenants.pessoa_id`. Os módulos do contrato
  são copiados para `tenant_modules`, que passa a ser a única fonte de módulos para o
  bloqueio, o menu e o login.
- `tenant_id NOT NULL` + chave estrangeira para `tenants` + índice em **todas** as tabelas
  com `tenant_id`. Há duas exceções de propósito, porque são catálogos globais:
  - `eventos`: os feriados nacionais (`NULL`) aparecem para todos, e só a Qualidata edita;
  - `tabelas_itens`: só os tipos fiscais (CFOP, CST…) podem ser globais, com um `CHECK`
    que garante isso.
- A migration 133 cria colunas que as entidades já usavam, mas que nenhuma migration
  criava (`users.pessoa_id`, `sessao_min`, `editar_atendimento*`, `atendimentos.modulo`
  etc., além da tabela `sistema_configs`). Sem elas, **o login nem funcionava** num banco
  restaurado do backup.

### 2. Toda consulta filtrada pelo cliente logado

- Novo `src/common/tenant`. A função `tenantIdOf(user)` devolve o tenant ou responde 403,
  nunca `null`, e `stripProtectedFields(body)` descarta `id`, `tenantId` e as datas de
  controle vindas do corpo da requisição.
- Todos os services foram ajustados: financeiro, cadastros, administrativo, pessoas,
  usuários e perfis, escritórios, empresas, estrutura organizacional, SMTP, WhatsApp, IA,
  tabelas, menu e e-mail.
- Rede de segurança 1: o TypeORM foi configurado com
  `invalidWhereValuesBehavior: 'throw'`. Um filtro vazio agora vira erro em vez de
  vazamento.
- Rede de segurança 2: qualquer `tenantId`/`tenant_id` no corpo de qualquer requisição é
  removido antes de chegar ao controller.

### 3. RLS no PostgreSQL (segunda camada)

- Todas as tabelas com `tenant_id`, mais `tenants` e `permissions`, têm uma policy. Cada
  conexão informa o tenant ativo. O cliente só lê e grava linhas do próprio tenant. A
  Qualidata, o login e as rotinas agendadas rodam com acesso liberado.
- **Para ligar o RLS**, rode `backend/scripts/rls/create-app-role.sql` (cria o usuário
  `globaloffice_app`) e troque o `.env` da API para esse usuário. As migrations continuam
  com o dono das tabelas, configurado em `POSTGRES_MIGRATION_USER` e
  `POSTGRES_MIGRATION_PASSWORD`. Enquanto a API conectar com o dono das tabelas ou com
  um superusuário (ex.: `postgres`), o PostgreSQL ignora as policies. A proteção da
  aplicação (item 2) continua valendo.

### 4. Bloqueio de módulos (403)

- O `@RequireModule` agora aceita vários módulos: basta o cliente ter contratado um
  deles. O bloqueio consulta o banco a cada requisição, então suspender um módulo tem
  efeito na hora, sem esperar o token expirar.
- Mapeamento aplicado:

| Rotas | Exige |
|---|---|
| `administrativo/*` | Administrativo |
| `financeiro/*` | Financeiro |
| `cadastros/advogados*` | Jurídico |
| `cadastros/` impostos, contas financeiras, formas de pagamento, plano de contas, estrutura DRE | Financeiro |
| `cadastros/` produtos, serviços, taxas, grupo econômico | qualquer um dos três |
| `whatsapp/*` | WhatsApp |
| `ia/*` | IA |
| pessoas, tabelas, usuários, perfis, empresas, escritórios, SMTP, menu | comum a todos |

- Um teste (`module-coverage.spec.ts`) falha se alguma rota nova não declarar a proteção.
  Assim, o controller do Jurídico não tem como nascer aberto.

## Testes

- `npm test`: 47 testes passando, nos 12 arquivos de teste. Antes, 6 dos 7 arquivos de
  teste existentes falhavam por configuração do Jest, e isso foi corrigido. Entre os
  novos estão os testes do `ModuleGuard`, dos helpers, do hook de RLS, do contexto do
  tenant e da cobertura de rotas.
- `npm run test:e2e:tenancy`: 13 testes contra um PostgreSQL real, todos passando. Eles
  cobrem o 403 por módulo, o bloqueio imediato ao suspender um módulo, a leitura,
  alteração e exclusão entre clientes (404), `id`/`tenantId` no corpo, o `NOT NULL` e o
  RLS com o usuário restrito.
- Também testei manualmente: migrations aplicadas no **banco do backup** e num banco novo
  (incluindo reverter e aplicar de novo), a API rodando com o usuário restrito (RLS
  ativo), o fluxo completo de cadastrar uma pessoa, salvar o contrato e fazer login como
  cliente, e todas as 49 rotas GET, sem nenhum erro 500.

## Pontos de atenção

1. **Comportamento novo no Cadastro de Pessoas.** Pessoa cadastrada pela Qualidata com
   CPF/CNPJ vira um tenant com usuário `gerente`, como antes, mas agora o gerente é
   *controller*, igual aos clientes criados pela tela de tenants. Sem isso ele não via
   menu nenhum. Antes, o segundo cliente desse fluxo dava erro, porque um índice único
   só permitia **um** usuário "gerente" sem tenant.
2. **Dados que clientes desse fluxo gravaram com `NULL`** não têm como ser separados por
   dono e ficam com a Qualidata. No backup não havia nenhum. Se o banco de
   desenvolvimento tiver dados de teste assim, vale conferir.
3. **Os 4 clientes de teste do backup** (Rodrigo, Eduardo, Gustavo, QD Tecnologia) não têm
   nenhum módulo em `tenant_modules`. Logo, recebem 403 em Financeiro e Administrativo,
   e o menu deles já vinha vazio. É só ativar os módulos pela tela de tenants.
4. **O mapeamento dos cadastros** acima é uma proposta minha, e dá para ajustar.
5. **Fora do escopo, mas encontrado:**
   - os arquivos enviados ficam em `/uploads` sem exigir login, então quem souber o
     caminho baixa o arquivo de qualquer cliente;
   - o refresh token é gravado sem hash;
   - a migration 021 falha num banco novo se rodar dentro de transação (use
     `migration:run -t none` numa instalação do zero);
   - o módulo DJEN do contrato não existe no enum `module_code`.
