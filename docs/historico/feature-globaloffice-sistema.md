# Feature: Sistema GlobalOffice — Plataforma Multi-módulo para Escritórios de Advocacia

**Status:** Em desenvolvimento
**Prioridade:** Alta
**Data de Criação:** 2026-07-18
**Card UUID:** 029e51a5-cadd-46d7-8995-a1def0998231

---

## Resumo Executivo

Desenvolvimento do sistema GlobalOffice — uma plataforma web multi-módulo para escritórios de advocacia. O sistema replica e moderniza as funcionalidades documentadas no sistema legado GlobalOfficeWeb (www.globalofficeweb.com.br), com arquitetura SaaS onde cada cliente contrata apenas os módulos que necessita.

A documentação completa de todas as telas e funcionalidades está em:
- `/workspace/todo/globaloffice-documentacao-completa.md` (163k chars — referência principal)

---

## Contexto de Negócio

### Problema / Necessidade
O sistema legado GlobalOfficeWeb é uma aplicação desktop-like antiga sem interface moderna. A Qualidata precisa de uma versão moderna, web-first, com controle granular de acesso por módulos contratados por cliente.

### Modelo de Negócio
- **Multi-cliente SaaS:** todos os clientes (escritórios) na mesma plataforma, dados isolados por tenant
- **Módulos contratáveis:** cada cliente contrata os módulos que precisa e paga por eles
- **Ativação granular:** dentro de cada módulo, há funcionalidades específicas que podem ser habilitadas/desabilitadas por cliente
- **Administrador Master (Qualidata):** controla quais módulos e funcionalidades cada cliente pode acessar

### Objetivo
Criar uma plataforma moderna, intuitiva e escalável que substitua o sistema legado, mantendo toda a riqueza funcional documentada.

---

## Módulos do Sistema

### Módulo 0 — Base (obrigatório para todos)
Presente em todos os contratos, não pode ser desabilitado:
- Autenticação (login, logout, 2FA)
- Gestão de usuários e perfis de acesso
- Cadastros base: Clientes/Pessoas, Empresas, Escritórios, Advogados, Usuários
- Tabelas de configuração do sistema
- Dashboard inicial personalizado por perfil

### Módulo 1 — Jurídico
- Cadastro e acompanhamento de processos
- Controle de prazos judiciais
- Audiências (registro e consulta)
- Contratos de honorários
- Cobranças/Execuções
- Acordos de pagamento
- Jurisprudências
- Anamnese jurídica (com IA integrada)
- Diários oficiais (monitoramento de publicações)
- Foros
- Sub-funcionalidades específicas configuráveis por cliente

### Módulo 2 — Financeiro
- Lançamento e consulta de receitas
- Lançamento e consulta de despesas
- Quitação e estornos
- Contas financeiras (conciliação bancária)
- Boletos (geração, remessa, retorno)
- Honorários jurídicos
- Contratos financeiros
- DRE e Fluxo de Caixa
- NFSe (emissão de nota fiscal)
- Comissões
- Gestão de cobrança
- Estoque
- Propostas

### Módulo 3 — Administrativo
- Agenda (atendimento e geral)
- Calendário e eventos
- Registro de atendimento
- Banco de horas e cronômetros
- Lançamento de atividades
- Controle de ponto (registro, consulta, ajustes)
- Tarefas (registro, fluxo, kanban, quadro de atividades)
- Documentos (digitalização, registro, editor, impressão)
- Controle de acesso ao sistema

### Módulo 4 — Integração WhatsApp (add-on)
- Configuração de chatbot WhatsApp
- Histórico de mensagens
- (Módulo vendido separadamente — quando não contratado, não aparece no menu)

### Módulo 5 — Inteligência Artificial (add-on)
- Configuração de ChatGPT (API key)
- Configuração de Google Gemini (API key)
- Consultas e análises jurídicas via IA

---

## Controle de Acesso — Regras de Negócio Críticas

### Hierarquia de usuários
1. **Admin Master (Qualidata):** acesso total, gerencia todos os clientes, define módulos contratados
2. **Admin do Cliente:** gerencia usuários e configurações do seu escritório
3. **Usuário Operacional:** acessa apenas o que seu perfil permite dentro dos módulos contratados

### Regras de visibilidade do menu
- Um cliente que NÃO contratou o Módulo Jurídico NÃO vê o menu Jurídico
- Dentro do Módulo Jurídico, uma funcionalidade específica (ex: Anamnese IA) pode ser habilitada/desabilitada individualmente
- Funcionalidades desenvolvidas especificamente para um cliente não aparecem para outros
- O Admin Master (Qualidata) vê o menu de administração global, não o menu operacional

### Controle de acesso por usuário (dentro do cliente)
- Perfil de usuário com 37+ módulos configuráveis (matriz de permissões)
- Restrição por horário de acesso (dia da semana + janela de horário)
- Data de expiração do acesso
- Vinculação a um cliente específico
- Flag Controller (usuário com privilégios elevados)

---

## Stack Tecnológica (base existente no projeto)

### Backend (`/workspace/backend/`)
- **Runtime:** Node.js com NestJS
- **ORM:** TypeORM com PostgreSQL
- **Autenticação:** JWT (variáveis JWT_SECRET e JWT_EXPIRATION já configuradas)
- **Banco:** PostgreSQL (credenciais via variáveis de ambiente POSTGRES_*)

### Frontend (`/workspace/globaloffice/`)
- **Framework:** React 18 com TypeScript
- **Build:** Vite
- **Template base:** TailAdmin (já instalado com componentes prontos)
- **API URL:** variável de ambiente VITE_API_URL

### Referências de Design
- Template TailAdmin já presente em `/workspace/globaloffice/src/`
- Inspiração de layout: dashboard estilo analytics com sidebar, cards de métricas, tabelas modernas
- Requisitos: sistema intuitivo, visual limpo, responsivo

---

## Requisitos Funcionais Prioritários (MVP)

### RF01 — Autenticação e Controle de Acesso (CRÍTICO)
- Login com usuário/senha + opção de 2FA
- JWT para sessões
- Middleware que valida módulos contratados por cliente em cada rota
- Menu dinâmico: mostrar apenas módulos e sub-itens habilitados para o cliente logado

### RF02 — Painel Admin Master (Qualidata)
- Listagem de clientes (escritórios)
- Ativação/desativação de módulos por cliente
- Configuração de funcionalidades específicas por cliente
- Gestão de usuários de todos os clientes
- Visualização de conexões ativas

### RF03 — Cadastros Base
- CRUD completo de Pessoas/Clientes (com multi-abas: Dados, Endereço, Contato, Financeiro)
- CRUD de Advogados (com todos os campos documentados + controle de horários e notificações)
- CRUD de Usuários (com perfis, restrições de horário, data expiração)
- CRUD de Empresas e Escritórios
- Gestão de Perfis de usuário (matriz de permissões com 37+ módulos)

### RF04 — Dashboard Inicial
- Dashboard diferente por perfil (Admin Master, Admin Cliente, Operacional)
- Cards de métricas relevantes por módulo contratado
- Atalhos rápidos para as funcionalidades mais usadas
- Agenda/próximos prazos para perfis jurídicos

### RF05 — Módulo Jurídico (primeira prioridade operacional)
- Cadastro de processos com todos os campos documentados (5 abas)
- Controle de prazos (cadastro, consulta, alertas)
- Audiências (registro e consulta)
- Consulta de processos com filtros avançados

---

## Arquitetura de Dados — Entidades Principais

### Tenants / Clientes
```
Cliente (tenant)
  - id, nome, cnpj, status
  - módulos habilitados (JSON ou tabela relacional)
  - funcionalidades específicas habilitadas

ModuloCliente
  - cliente_id, modulo_code, ativo, config_json
```

### Usuários
```
Usuario
  - id, nome, email, cpf, senha_hash
  - cliente_id (FK)
  - perfil_id (FK)
  - controller (boolean)
  - data_expiracao
  - horario_acesso (JSON: dias_semana[], hora_inicio, hora_fim)
  - ativo

Perfil
  - id, nome, cliente_id
  - permissoes (JSON: lista de módulos/ações)
```

### Exemplo de entidades operacionais (Jurídico)
```
Processo
  - id, numero, cliente_id, advogado_responsavel_id
  - tipo_acao, fase, situacao
  - parte_contraria, representante_adverso
  - valor_causa, data_distribuicao
  - foro, vara, comarca
  - observacoes
  - abas: partes, movimentos, prazos, financeiro, documentos

Prazo
  - id, processo_id, descricao, data_prazo
  - tipo_compromisso, responsavel_id
  - status (pendente/cumprido/perdido)
```

---

## Critérios de Aceitação

### Autenticação e Acesso
- [ ] Dado um usuário válido, quando ele faz login, então recebe JWT e é redirecionado ao dashboard
- [ ] Dado um cliente sem Módulo Financeiro, quando o usuário logado acessa `/financeiro`, então recebe 403
- [ ] Dado um usuário com restrição de horário (08h-18h seg-sex), quando acessa fora do horário, então login é bloqueado com mensagem clara
- [ ] Dado um perfil sem permissão de "Excluir Processo", quando usuário tenta excluir, então o botão não aparece na interface

### Menu Dinâmico
- [ ] Menu exibe apenas os módulos habilitados para o cliente do usuário logado
- [ ] Sub-itens de menu também são filtrados por funcionalidades habilitadas
- [ ] Admin Master vê menu próprio (diferente do menu operacional dos clientes)

### Cadastros
- [ ] CRUD completo de Advogados com todos os campos documentados
- [ ] CRUD completo de Pessoas com abas (Dados, Endereço, Contato, Financeiro)
- [ ] Gestão de usuários com controles de horário e expiração funcionando

---

## Dependências e Integrações

### Internas
- PostgreSQL: banco de dados principal (já provisionado)
- Redis: cache de sessões e dados frequentes (já disponível)

### Externas (futuras)
- API ChatGPT (OpenAI) — Módulo IA
- API Google Gemini — Módulo IA
- Webhooks WhatsApp — Módulo WhatsApp
- APIs de Diários Oficiais — Módulo Jurídico › Diários

---

## Referência Completa de Funcionalidades

Ver arquivo completo: `/workspace/todo/globaloffice-documentacao-completa.md`

Este arquivo contém a documentação detalhada de todas as 203 telas do sistema (180 perfil operacional + 23 perfil master), incluindo:
- Campos de formulário com tipo, obrigatoriedade e opções
- Colunas de listagem
- Botões de ação com tooltips
- Comportamentos especiais de cada tela

---

## Escopo da Primeira Entrega (MVP)

1. Autenticação + controle de acesso + menu dinâmico
2. Painel Admin Master básico (gestão de clientes e módulos)
3. Cadastros base (Pessoas, Advogados, Usuários, Perfis)
4. Dashboard inicial com layout moderno
5. Módulo Jurídico — Processos e Prazos (core)

Demais módulos serão implementados em sprints subsequentes.
