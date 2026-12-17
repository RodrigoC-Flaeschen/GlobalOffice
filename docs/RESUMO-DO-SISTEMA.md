# GlobalOffice — Resumo do Sistema Desenvolvido

**Gerado em:** 08/12/2026
**O que é:** sistema de gestão online para escritórios de advocacia e empresas de serviço, no estilo "um sistema, vários clientes". Cada cliente (chamado de *tenant*, ou "cliente contratante") vê apenas os módulos que contratou e os dados dele.
**Empresa responsável:** Qualidata Informática.

---

## 1. Visão geral em números

| Item | Quantidade |
|---|---|
| Telas no sistema (frontend) | cerca de 150 telas |
| Telas de cadastro de tabelas auxiliares | 57 |
| Grupos de funções no servidor (backend) | 21 |
| Operações disponíveis no servidor | cerca de 250 |
| Tabelas no banco de dados | 58 |
| Etapas de construção do banco (migrações) | 78 |
| Clientes cadastrados no banco | 5 |
| Usuários cadastrados no banco | 8 |

## 2. Como o sistema é organizado

O sistema tem três partes principais:

1. **Sistema principal (`globaloffice`)** — o que o usuário vê e usa no navegador (telas, menus, formulários).
2. **Servidor (`backend`)** — o "cérebro": guarda os dados, valida o login e aplica as regras.
3. **Site institucional (`site`)** — página de apresentação do produto (Qualidata).

### Tipos de usuário
- **Administrador Master (Qualidata):** gerencia os clientes contratantes, decide quais módulos cada um recebe e configura integrações. Vê um menu próprio.
- **Gerente:** administra o próprio cliente (usuários, perfis, cadastros) e usa os módulos contratados.
- **Operador:** usa o sistema no dia a dia, conforme as permissões do seu perfil.

### Regras de acesso importantes
- O menu muda conforme os **módulos contratados** pelo cliente (ex.: quem não contratou o Financeiro não vê o Financeiro).
- Alguns recursos dentro de um módulo podem ser liberados ou bloqueados individualmente (hoje só Cobranças/Execuções, no Jurídico).
- Cada cliente enxerga somente seus próprios dados.
- Login com senha, renovação automática de sessão, **recuperação de senha por e-mail** e **autenticação em 2 fatores** (opcional, por cliente).
- Exclusões são "suaves": o registro some da tela, mas pode ser recuperado no banco.

---

## 3. Módulos e telas

Legenda de situação: ✅ tela construída · 🚧 tela construída, mas com partes ainda em desenvolvimento · ⏳ previsto no menu, ainda sem tela.

### 3.1 Início
- ✅ **Dashboard (Início):** painel de abertura com resumos para o usuário.

### 3.2 Administração Master (somente Qualidata)
- ✅ **Clientes (Tenants):** cadastrar, ativar/inativar clientes, definir limite de usuários, período de teste e 2 fatores.
- ✅ **Módulos por cliente:** liberar ou retirar módulos e recursos de cada cliente.
- ✅ **Menu do Sistema:** configuração do menu.
- ✅ **Cadastros do Master:** Cadastro e Consulta de Pessoas, Empresas, Escritórios, Estrutura Organizacional, SMTP (envio de e-mails), Perfis e Usuários.
- ✅ **WhatsApp:** Configurar WhatsApp, Histórico de Mensagens; 🚧 Configurar Chatbot.
- ✅ **Inteligência Artificial:** configuração das chaves de acesso ao ChatGPT, Google Gemini e Claude.
- ✅ **Tabelas do Master:** Autenticação em 2 Fatores, Conexões Ativas, Índices e Tabelas de Correção; 🚧 Classificações de Clientes, Grupos de Clientes, Matérias, Profissões, Ramos de Atividade, Tipos de Contato, Tipos de Documento, Tipos de Perfil, Tratamentos (telas simples/em montagem).

### 3.3 Módulo Base — Cadastros (todos os clientes)
- ✅ **Pessoas / Clientes** (com grupos, documentos, contatos e contratos) e **Consulta de Pessoas**
- ✅ **Empresas**, **Escritórios**, **Estrutura Organizacional**
- ✅ **Usuários** (com foto) e **Perfis de Acesso**
- ✅ **Advogados** e **Advogado Contrário**
- ✅ **Produtos** (com foto), **Serviços**, **Impostos**, **Taxas**
- ✅ **Contas Financeiras** (com saldo atual), **Formas de Pagamento** (com modelo de boleto)
- ✅ **Grupos Econômicos**, **Plano de Contas**, **Estrutura DRE**, **Tabela de Honorários**
- ✅ **Configuração de SMTP** (e-mail)

### 3.4 Tabelas auxiliares (57 telas de listas padronizadas)
Listas usadas nos demais cadastros, todas com o mesmo padrão (incluir, editar, excluir, buscar):
- **Jurídicas:** Áreas, Ramos do Direito, Classe de Processos, Classificação de Processos, Fases e Situações do Processo, Tipos de Ação, Tipos de Audiência, Tipos de Sentença, Tipos de Execução, Órgão Julgador, Relatores, Objeto da Ação, Qualificações, Especialidades de Advogados, Classificação de Advogados, Fases e Situações de Acordo, Compromissos e Prazos.
- **Atendimento e tarefas:** Assuntos de Atendimento, Tipos de Atendimento, Assuntos de Tarefas, Tipos de Tarefa, Classificação de Tarefas, Tarefas Financeiras.
- **Financeiras e fiscais:** Centros de Custos, Classificações Financeiras, Histórico Padrão, Tipos de Cobrança, Itens de Cobrança, Tipos de Contrato, Tipos de Movimento, Tipos de Abono, Opções de Pagamento, Natureza da Operação, CFOP, CSOSN, CST (ICMS, IPI, PIS, COFINS), Origem das Mercadorias, Justificativas de Cancelamento e de Inutilização.
- **Textos prontos:** Instruções Padronizadas, Observações Padronizadas.

### 3.5 Módulo Administrativo ✅
- **Agendas:** Agenda de Atendimento, Agenda Geral (compromissos, com visão em dia/semana/mês/lista, cores por tipo, detalhes ao clicar), Calendário e Consulta de Calendário (com feriados nacionais já cadastrados), Registro de Eventos.
- **Atendimento:** Registro e Acompanhamento de atendimentos; Consulta de Atendimento.
- **Banco de Horas:** Cronômetros (marcar o tempo trabalhado), Lançamento de Atividades, Consulta do Banco de Horas (por executor).
- **Controladoria (tarefas):** Registro de Tarefas (com ocorrências e documentos anexos), Consulta de Tarefas, Fluxo de Tarefas, Quadro de Atividades e Quadro Kanban.
- **Documentos:** Documentos Digitalizados, Documentos Registrados, Editor de Documentos (modelos com cabeçalho, rodapé, marca d'água e imagens), Geração para Impressão, Configurações de Folha.

### 3.6 Módulo Financeiro 🚧 (a maior parte construída)
- **Receitas:** Lançamento, Consulta, Quitação, Estornos.
- **Despesas:** Lançamento, Consulta, Quitação, Estornos.
- **Contas:** Consulta, Movimentação, Conciliação Bancária (🚧).
- **Contratos:** Cadastro, Consulta, Títulos de Cobrança.
- **Rascunho:** Lançamento e Consulta de lançamentos provisórios.
- **Acesso Direto:** DRE, Fluxo de Caixa, Controle de Propostas.
- **Boletos:** Cadastro, Consulta, Arquivo de Remessa e de Retorno (🚧).
- **Comissões:** Consulta e Controle (🚧).
- **Estoque:** Consulta e Movimentação.
- **Gestão de Cobrança:** Unidades, Importação por Excel, Registros, Relatórios, Textos para Notificações.
- **NFSe (nota fiscal de serviço):** Status do Serviço, Importação de XML, Envio de XML ao Contador (🚧).
- **Configurações:** Empresa Ativa, Padrão para Receitas, Boletos (🚧), Comissões, NFe (🚧), NFSe, Cobrança, Modelos de Notas.

### 3.7 Módulo Jurídico ⏳
Está definido no menu, mas **as telas ainda não foram construídas** (hoje abrem uma tela "Em desenvolvimento"):
- Processual: Cadastro e Consulta de Processos, Prazos Judiciais, Andamentos, Anamnese Jurídica (com IA), Gráficos, Pasta Automática, Pré-participantes, Tarefas do Processo, Financeiro Jurídico.
- Audiências (consulta, registro, prepostos), Acordos de Pagamento, Cobranças/Execuções (devedores, petições), Contratos de Honorários, Diários Oficiais (8 telas), Foros, Jurisprudências, Cálculos (atualização monetária).

### 3.8 Módulos opcionais
- **WhatsApp** (vendido à parte) e **Inteligência Artificial** (vendido à parte): hoje existem as telas de configuração; o uso efetivo (chatbot, consultas por IA) ainda depende de conclusão.

---

## 4. Banco de dados (resumo)

58 tabelas, agrupadas assim:
- **Acesso e clientes:** clientes (tenants), usuários, perfis, permissões, módulos e recursos de cada cliente, sessões, recuperação de senha, códigos de 2 fatores.
- **Cadastros:** pessoas (e seus grupos, documentos, contatos, contratos), empresas, escritórios, estrutura organizacional, advogados, produtos, serviços, impostos, taxas, contas, formas de pagamento, grupos econômicos, plano de contas, estrutura DRE.
- **Tabelas auxiliares:** lista única de itens por tipo.
- **Administrativo:** agendas, eventos, atendimentos, banco de horas, cronômetros, tarefas (fluxos, ocorrências, documentos), documentos digitalizados/registrados, modelos e configurações de folha, feriados nacionais.
- **Financeiro:** receitas, despesas, movimentações, contratos, boletos e demais tabelas do módulo.
- **Integrações:** configurações de e-mail (SMTP), IA, WhatsApp e histórico de mensagens, índices de correção.

---

## 5. Pontos de atenção

1. **Dados no backup:** o banco desta cópia contém os 5 clientes e 8 usuários cadastrados pela carga inicial e 14 eventos de agenda. Não há dados de uso real (processos, lançamentos financeiros etc.) nesta cópia.
2. **Segurança:** o backup contém as senhas dos usuários em formato embaralhado (não legível), mas deve ser guardado em local protegido e **nunca** enviado por e-mail ou chat.
3. **Correções feitas para gerar o backup:** duas etapas de construção do banco (arquivos de migração 20 e 21) falhavam ao criar um banco do zero. Foram ajustadas com mudanças mínimas, sem alterar o resultado final.
4. **Módulo Jurídico** é o principal item pendente de construção.
5. **Documentação detalhada anterior** (mapa completo do sistema original GlobalOffice Web, com 189 itens): `todo/globaloffice-documentacao-completa.md`.
