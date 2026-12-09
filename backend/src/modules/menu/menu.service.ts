/*
 * MenuService — builds the dynamic sidebar menu for the logged-in user.
 *
 * For master users (Qualidata): returns the static MASTER_MENU.
 * For client users: builds a dynamic menu based on two criteria:
 *   1. Which modules the client has contracted (tenant_modules)
 *   2. The saved "Menu do Sistema" config (sistema_configs, chave = 'menu-sistema')
 *      - Shared sections (Cadastros, Tabelas, Configurações): only items whose
 *        `sistemas` flags overlap the client's contracted modules are shown
 *      - Module sections (Jurídico, Financeiro, etc.): shown fully if contracted
 */
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TenantModuleEntity } from '../tenant-modules/entities/tenant-module.entity';
import { TenantFeatureEntity } from '../tenant-modules/entities/tenant-feature.entity';
import { PermissionEntity } from '../users/entities/permission.entity';
import { UserEntity } from '../users/entities/user.entity';
import { SistemaConfigService } from '../sistema-config/sistema-config.service';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { tenantIdOf } from 'src/common/tenant';
import { hasFullAccess } from '../auth/full-access';

interface MenuItemDef {
  key: string;
  label: string;
  path: string;
  featureKey?: string;
}

interface SubGroupDef {
  key: string;
  label: string;
  children: MenuItemDef[];
}

interface ModuleDef {
  label: string;
  icon: string;
  children?: MenuItemDef[];
  subGroups?: SubGroupDef[];
}

// Types mirroring the saved config from MenuSistemaPage
interface SavedMenuItem {
  key: string;
  label: string;
  subgroup?: string;
  sistemas?: string[];
}

type SavedMenuState = Record<string, SavedMenuItem[]>;

// ─── Master Menu (Qualidata only) ─────────────────────────────────────────────

const MASTER_MENU = [
  { key: 'inicio', label: 'Início', icon: 'home', path: '/dashboard' },
  {
    key: 'master-cadastros',
    label: 'Cadastros',
    icon: 'users',
    children: [
      {
        key: 'master-pessoas',
        label: 'Cadastro de Pessoas',
        path: '/cadastros/pessoas',
      },
      {
        key: 'master-smtp',
        label: 'Configuração de SMTP',
        path: '/cadastros/smtp',
      },
      {
        key: 'master-consulta-pessoas',
        label: 'Consulta Cadastro Pessoas',
        path: '/cadastros/consulta-pessoas',
      },
      {
        key: 'master-empresas',
        label: 'Empresas',
        path: '/cadastros/empresas',
      },
      {
        key: 'master-escritorios',
        label: 'Escritórios',
        path: '/cadastros/escritorios',
      },
      {
        key: 'master-estrutura-org',
        label: 'Estrutura Organizacional',
        path: '/cadastros/estrutura-organizacional',
      },
      {
        key: 'master-perfis',
        label: 'Perfis de Usuários',
        path: '/usuarios/perfis',
      },
      { key: 'master-usuarios', label: 'Usuários', path: '/usuarios' },
    ],
  },
  {
    key: 'master-whatsapp',
    label: 'Integração WhatsApp',
    icon: 'message-circle',
    children: [
      {
        key: 'master-whatsapp-chatbot',
        label: 'Configurar Chatbot',
        path: '/whatsapp/chatbot',
      },
      {
        key: 'master-whatsapp-config',
        label: 'Configurar WhatsApp',
        path: '/whatsapp/config',
      },
      {
        key: 'master-whatsapp-historico',
        label: 'Histórico de Mensagens',
        path: '/whatsapp/historico',
      },
    ],
  },
  {
    key: 'master-ia',
    label: 'Inteligência Artificial',
    icon: 'brain',
    children: [
      {
        key: 'master-ia-chatgpt',
        label: 'Configurar ChatGPT',
        path: '/ia/chatgpt',
      },
      {
        key: 'master-ia-gemini',
        label: 'Configurar Google Gemini',
        path: '/ia/gemini',
      },
      {
        key: 'master-ia-claude',
        label: 'Configurar Claude IA',
        path: '/ia/claude',
      },
    ],
  },
  {
    key: 'master-configuracoes',
    label: 'Configurações / Integrações',
    icon: 'settings',
    children: [
      {
        key: 'master-menu-sistema',
        label: 'Menu do Sistema',
        path: '/configuracoes/menu-sistema',
      },
    ],
  },
  {
    key: 'master-tabelas',
    label: 'Tabelas',
    icon: 'table2',
    children: [
      {
        key: 'master-autenticacao-2fa',
        label: 'Autenticação em 2 Fatores',
        path: '/tabelas/autenticacao-2fa',
      },
      {
        key: 'master-class-clientes',
        label: 'Classificações de Clientes',
        path: '/tabelas/class-clientes',
      },
      {
        key: 'master-conexoes-ativas',
        label: 'Conexões Ativas',
        path: '/tabelas/conexoes-ativas',
      },
      {
        key: 'master-grupos-clientes',
        label: 'Grupos de Clientes',
        path: '/tabelas/grupos-clientes',
      },
      {
        key: 'master-indices-correcao',
        label: 'Índices de Correção',
        path: '/tabelas/indices-correcao',
      },
      { key: 'master-materias', label: 'Matérias', path: '/tabelas/materias' },
      {
        key: 'master-profissoes',
        label: 'Profissões',
        path: '/tabelas/profissoes',
      },
      {
        key: 'master-ramos-atividade',
        label: 'Ramos da Atividade',
        path: '/tabelas/ramos-atividade',
      },
      {
        key: 'master-tabelas-correcao',
        label: 'Tabelas de Correção',
        path: '/tabelas/tabelas-correcao',
      },
      {
        key: 'master-tipos-contato',
        label: 'Tipos de Contato',
        path: '/tabelas/tipos-contato',
      },
      {
        key: 'master-tipos-documento',
        label: 'Tipos de Documento',
        path: '/tabelas/tipos-documento',
      },
      {
        key: 'master-tratamentos',
        label: 'Tratamentos',
        path: '/tabelas/tratamentos',
      },
    ],
  },
];

// ─── Client Module Menu (path/feature reference) ──────────────────────────────
// Used as a path lookup table for building client menus dynamically.

const MODULE_MENU: Record<string, ModuleDef> = {
  cadastros: {
    label: 'Cadastros',
    icon: 'users',
    children: [
      { key: 'advogados', label: 'Advogados', path: '/cadastros/advogados' },
      {
        key: 'advogado-contrario',
        label: 'Advogado Contrário',
        path: '/cadastros/advogado-contrario',
      },
      { key: 'impostos', label: 'Impostos', path: '/cadastros/impostos' },
      {
        key: 'pessoas',
        label: 'Pessoas / Clientes',
        path: '/cadastros/pessoas',
      },
      { key: 'produtos', label: 'Produtos', path: '/cadastros/produtos' },
      { key: 'servicos', label: 'Serviços', path: '/cadastros/servicos' },
      { key: 'taxas', label: 'Taxas', path: '/cadastros/taxas' },
      { key: 'smtp', label: 'Config. de SMTP', path: '/cadastros/smtp' },
      {
        key: 'consulta-pessoas',
        label: 'Consulta de Pessoas',
        path: '/cadastros/consulta-pessoas',
      },
      {
        key: 'contas-financeiras',
        label: 'Contas Financeiras',
        path: '/cadastros/contas-financeiras',
      },
      { key: 'empresas', label: 'Empresas', path: '/cadastros/empresas' },
      {
        key: 'escritorios',
        label: 'Escritórios',
        path: '/cadastros/escritorios',
      },
      {
        key: 'estrutura-org',
        label: 'Estrutura Organizacional',
        path: '/cadastros/estrutura-organizacional',
      },
      {
        key: 'estrutura-dre',
        label: 'Estrutura DRE',
        path: '/cadastros/estrutura-dre',
      },
      {
        key: 'formas-pagamento',
        label: 'Formas de Pagamento',
        path: '/cadastros/formas-pagamento',
      },
      {
        key: 'grupos-economicos',
        label: 'Grupos Econômicos',
        path: '/cadastros/grupos-economicos',
      },
      { key: 'perfis', label: 'Perfis de Acesso', path: '/usuarios/perfis' },
      {
        key: 'plano-contas',
        label: 'Plano de Contas',
        path: '/cadastros/plano-contas',
      },
      {
        key: 'tabela-honorarios',
        label: 'Tabela de Honorários',
        path: '/cadastros/tabela-honorarios',
      },
      { key: 'usuarios', label: 'Usuários', path: '/usuarios' },
    ],
  },

  juridico: {
    label: 'Jurídico',
    icon: 'scale',
    subGroups: [
      {
        key: 'acordos',
        label: 'Acordos de Pagamento',
        children: [
          {
            key: 'acordos-cadastro',
            label: 'Cadastro de Acordos',
            path: '/juridico/acordos/cadastro',
          },
          {
            key: 'acordos-consulta',
            label: 'Consulta Acordos',
            path: '/juridico/acordos/consulta',
          },
        ],
      },
      {
        key: 'audiencias',
        label: 'Audiências',
        children: [
          {
            key: 'audiencias-consulta',
            label: 'Consulta Audiências',
            path: '/juridico/audiencias/consulta',
          },
          {
            key: 'audiencias-registro',
            label: 'Registro de Audiências',
            path: '/juridico/audiencias/registro',
          },
          {
            key: 'prepostos',
            label: 'Cadastro de Prepostos',
            path: '/juridico/audiencias/prepostos',
          },
        ],
      },
      {
        key: 'calculos',
        label: 'Cálculos',
        children: [
          {
            key: 'atualizacao-monetaria',
            label: 'Atualização Monetária',
            path: '/juridico/calculos/atualizacao-monetaria',
          },
        ],
      },
      {
        key: 'cobrancas',
        label: 'Cobranças / Execuções',
        children: [
          {
            key: 'devedores-cadastro',
            label: 'Cadastro de Devedores',
            path: '/juridico/cobrancas/devedores',
          },
          {
            key: 'devedores-consulta',
            label: 'Consulta Devedores',
            path: '/juridico/cobrancas/consulta',
          },
          {
            key: 'gerar-peticao',
            label: 'Gerar Petição',
            path: '/juridico/cobrancas/peticao',
          },
        ],
      },
      {
        key: 'contratos-honor',
        label: 'Contrato Honorários',
        children: [
          {
            key: 'contratos-honor-cadastro',
            label: 'Cadastro Cont.Honorários',
            path: '/juridico/contratos-honorarios/cadastro',
          },
          {
            key: 'contratos-honor-consulta',
            label: 'Consulta Cont.Honorários',
            path: '/juridico/contratos-honorarios/consulta',
          },
          {
            key: 'contratos-honor-parcelas',
            label: 'Parcelas Cont.Honorários',
            path: '/juridico/contratos-honorarios/parcelas',
          },
        ],
      },
      {
        key: 'diarios',
        label: 'Diários',
        children: [
          {
            key: 'diarios-config',
            label: 'Configurações Diários',
            path: '/juridico/diarios/config',
            featureKey: 'diarios',
          },
          {
            key: 'diarios-publicacoes',
            label: 'Consulta Publicações',
            path: '/juridico/diarios/publicacoes',
            featureKey: 'diarios',
          },
          {
            key: 'diarios-destaques',
            label: 'Destaques nas Publicações',
            path: '/juridico/diarios/destaques',
            featureKey: 'diarios',
          },
          {
            key: 'diarios-nomes',
            label: 'Nomes Credenciados',
            path: '/juridico/diarios/nomes',
            featureKey: 'diarios',
          },
          {
            key: 'diarios-gestor',
            label: 'Gestor de Publicações',
            path: '/juridico/diarios/gestor',
            featureKey: 'diarios',
          },
          {
            key: 'diarios-excecoes-orgaos',
            label: 'Exceções - Órgãos',
            path: '/juridico/diarios/excecoes-orgaos',
            featureKey: 'diarios',
          },
          {
            key: 'diarios-excecoes-varas',
            label: 'Exceções - Varas',
            path: '/juridico/diarios/excecoes-varas',
            featureKey: 'diarios',
          },
          {
            key: 'diarios-tarefas',
            label: 'Tarefas Vinc. à Publicação',
            path: '/juridico/diarios/tarefas',
            featureKey: 'diarios',
          },
        ],
      },
      {
        key: 'foros',
        label: 'Foros',
        children: [
          {
            key: 'foros-cadastro',
            label: 'Cadastro de Foros',
            path: '/juridico/foros/cadastro',
          },
          {
            key: 'foros-consulta',
            label: 'Consulta Foros',
            path: '/juridico/foros/consulta',
          },
        ],
      },
      {
        key: 'jurisprudencias',
        label: 'Jurisprudências',
        children: [
          {
            key: 'jurisprudencias-pesquisa',
            label: 'Pesquisa Jurisprudências',
            path: '/juridico/jurisprudencias/pesquisa',
          },
          {
            key: 'jurisprudencias-registro',
            label: 'Registro de Jurisprudências',
            path: '/juridico/jurisprudencias/registro',
          },
        ],
      },
      {
        key: 'processual',
        label: 'Processual',
        children: [
          {
            key: 'anamnese',
            label: 'Anamnese Jurídica',
            path: '/juridico/anamnese',
            featureKey: 'anamnese_ia',
          },
          {
            key: 'andamentos',
            label: 'Cadastro de Andamentos',
            path: '/juridico/andamentos',
          },
          {
            key: 'prazos-cadastro',
            label: 'Cadastro de Prazos',
            path: '/juridico/prazos/cadastro',
          },
          {
            key: 'processos-cadastro',
            label: 'Cadastro de Processos',
            path: '/juridico/processos/cadastro',
          },
          {
            key: 'prazos-consulta',
            label: 'Consulta Prazos Judiciais',
            path: '/juridico/prazos/consulta',
          },
          {
            key: 'processos-consulta',
            label: 'Consulta Processos',
            path: '/juridico/processos/consulta',
          },
          {
            key: 'graficos',
            label: 'Gráficos Judiciais',
            path: '/juridico/graficos',
          },
          {
            key: 'financeiro-juridico',
            label: 'Financeiro Jurídico',
            path: '/juridico/financeiro',
          },
          {
            key: 'pasta-automatica',
            label: 'Pasta Automática',
            path: '/juridico/pasta-automatica',
          },
          {
            key: 'pre-participantes',
            label: 'Pré-participantes',
            path: '/juridico/pre-participantes',
          },
          {
            key: 'tarefas-processo',
            label: 'Tarefas Vinc. ao Processo',
            path: '/juridico/tarefas-processo',
          },
        ],
      },
    ],
  },

  financeiro: {
    label: 'Financeiro',
    icon: 'dollar-sign',
    subGroups: [
      {
        key: 'boletos',
        label: 'Boletos',
        children: [
          {
            key: 'boletos-remessa',
            label: 'Arquivo de Remessa',
            path: '/financeiro/boletos/remessa',
          },
          {
            key: 'boletos-retorno',
            label: 'Arquivo de Retorno',
            path: '/financeiro/boletos/retorno',
          },
          {
            key: 'boletos-cadastro',
            label: 'Cadastro de Boletos',
            path: '/financeiro/boletos/cadastro',
          },
        ],
      },
      {
        key: 'comissoes',
        label: 'Comissões',
        children: [
          {
            key: 'comissoes-consulta',
            label: 'Consulta Comissões',
            path: '/financeiro/comissoes/consulta',
          },
          {
            key: 'comissoes-controle',
            label: 'Controle de Comissões',
            path: '/financeiro/comissoes/controle',
          },
        ],
      },
      {
        key: 'config-fin',
        label: 'Configurações',
        children: [
          {
            key: 'config-boletos',
            label: 'Configurar Boletos',
            path: '/financeiro/config/boletos',
          },
          {
            key: 'config-comissoes',
            label: 'Configurar Comissões',
            path: '/financeiro/config/comissoes',
          },
          {
            key: 'config-nfe',
            label: 'Configurar NFe',
            path: '/financeiro/config/nfe',
          },
          {
            key: 'config-nfse',
            label: 'Configurar NFSe',
            path: '/financeiro/config/nfse',
          },
          {
            key: 'config-cobranca',
            label: 'Config. Gestão de Cobrança',
            path: '/financeiro/config/cobranca',
          },
          {
            key: 'empresa-ativa',
            label: 'Empresa Ativa',
            path: '/financeiro/config/empresa-ativa',
          },
          {
            key: 'modelos-notas',
            label: 'Modelos de Notas',
            path: '/financeiro/config/modelos-notas',
          },
          {
            key: 'padrao-receitas',
            label: 'Padrão para Receitas',
            path: '/financeiro/config/padrao-receitas',
          },
        ],
      },
      {
        key: 'contas-fin',
        label: 'Contas',
        children: [
          {
            key: 'conciliacao',
            label: 'Conciliação Bancária',
            path: '/financeiro/contas/conciliacao',
          },
          {
            key: 'contas-consulta',
            label: 'Consulta Contas',
            path: '/financeiro/contas/consulta',
          },
          {
            key: 'contas-movimentacao',
            label: 'Movimentação de Contas',
            path: '/financeiro/contas/movimentacao',
          },
        ],
      },
      {
        key: 'contratos-fin',
        label: 'Contratos',
        children: [
          {
            key: 'contratos-cadastro',
            label: 'Cadastro de Contratos',
            path: '/financeiro/contratos/cadastro',
          },
          {
            key: 'contratos-consulta',
            label: 'Consulta Contratos',
            path: '/financeiro/contratos/consulta',
          },
          {
            key: 'titulos-cobranca',
            label: 'Títulos de Cobrança',
            path: '/financeiro/contratos/titulos',
          },
        ],
      },
      {
        key: 'acesso-direto',
        label: 'Acesso Direto',
        children: [
          { key: 'dre', label: 'Consulta DRE', path: '/financeiro/dre' },
          {
            key: 'fluxo-caixa',
            label: 'Consulta Fluxo de Caixa',
            path: '/financeiro/fluxo-caixa',
          },
          {
            key: 'propostas',
            label: 'Controle de Propostas',
            path: '/financeiro/propostas',
          },
        ],
      },
      {
        key: 'despesas',
        label: 'Despesas',
        children: [
          {
            key: 'despesas-consulta',
            label: 'Consulta Despesas',
            path: '/financeiro/despesas/consulta',
          },
          {
            key: 'despesas-estornos',
            label: 'Estornos de Despesas',
            path: '/financeiro/despesas/estornos',
          },
          {
            key: 'despesas-lancamento',
            label: 'Lançamento Despesas',
            path: '/financeiro/despesas/lancamento',
          },
          {
            key: 'despesas-quitacao',
            label: 'Quitação de Despesas',
            path: '/financeiro/despesas/quitacao',
          },
        ],
      },
      {
        key: 'estoque',
        label: 'Estoque',
        children: [
          {
            key: 'estoque-consulta',
            label: 'Consulta Estoque',
            path: '/financeiro/estoque/consulta',
          },
          {
            key: 'estoque-movimentacao',
            label: 'Movimentação de Estoque',
            path: '/financeiro/estoque/movimentacao',
          },
        ],
      },
      {
        key: 'gestao-cobranca',
        label: 'Gestão de Cobrança',
        children: [
          {
            key: 'cobranca-unidades',
            label: 'Cadastro de Unidades',
            path: '/financeiro/gestao-cobranca/unidades',
          },
          {
            key: 'cobranca-importacao',
            label: 'Importação Excel',
            path: '/financeiro/gestao-cobranca/importacao',
          },
          {
            key: 'cobranca-registros',
            label: 'Registros de Cobrança',
            path: '/financeiro/gestao-cobranca/registros',
          },
          {
            key: 'cobranca-relatorios',
            label: 'Relatórios da Cobrança',
            path: '/financeiro/gestao-cobranca/relatorios',
          },
          {
            key: 'cobranca-textos',
            label: 'Textos para Notificações',
            path: '/financeiro/gestao-cobranca/textos',
          },
        ],
      },
      {
        key: 'nfse',
        label: 'NFSe',
        children: [
          {
            key: 'nfse-xml-contador',
            label: 'Enviar XML Contador',
            path: '/financeiro/nfse/xml-contador',
          },
          {
            key: 'nfse-importacao',
            label: 'Importação do XML',
            path: '/financeiro/nfse/importacao',
          },
          {
            key: 'nfse-status',
            label: 'Status do Serviço',
            path: '/financeiro/nfse/status',
          },
        ],
      },
      {
        key: 'rascunho',
        label: 'Rascunho',
        children: [
          {
            key: 'rascunho-consulta',
            label: 'Consulta Rascunhos',
            path: '/financeiro/rascunho/consulta',
          },
          {
            key: 'rascunho-lancamento',
            label: 'Lançamento Rascunhos',
            path: '/financeiro/rascunho/lancamento',
          },
        ],
      },
      {
        key: 'receitas',
        label: 'Receitas',
        children: [
          {
            key: 'receitas-consulta',
            label: 'Consulta Receitas',
            path: '/financeiro/receitas/consulta',
          },
          {
            key: 'receitas-estornos',
            label: 'Estornos de Receitas',
            path: '/financeiro/receitas/estornos',
          },
          {
            key: 'receitas-lancamento',
            label: 'Lançamento Receitas',
            path: '/financeiro/receitas/lancamento',
          },
          {
            key: 'receitas-quitacao',
            label: 'Quitação de Receitas',
            path: '/financeiro/receitas/quitacao',
          },
        ],
      },
    ],
  },

  administrativo: {
    label: 'Administrativo',
    icon: 'building-2',
    subGroups: [
      {
        key: 'agendas',
        label: 'Agendas',
        children: [
          {
            key: 'agenda-atendimento',
            label: 'Agenda de Atendimento',
            path: '/administrativo/agenda-atendimento',
          },
          { key: 'agenda', label: 'Agenda', path: '/administrativo/agenda' },
          {
            key: 'registro-eventos',
            label: 'Registro de Eventos',
            path: '/administrativo/eventos',
          },
        ],
      },
      {
        key: 'atendimento',
        label: 'Atendimento',
        children: [
          {
            key: 'consulta-atendimento',
            label: 'Consulta Atendimento',
            path: '/administrativo/consulta-atendimento',
          },
          {
            key: 'registro-atendimento',
            label: 'Registro e Acompanhamento',
            path: '/administrativo/atendimento',
          },
        ],
      },
      {
        key: 'banco-horas',
        label: 'Banco de Horas',
        children: [
          {
            key: 'banco-horas-consulta',
            label: 'Consulta Banco de Horas',
            path: '/administrativo/banco-horas/consulta',
          },
          {
            key: 'cronometros',
            label: 'Cronômetros',
            path: '/administrativo/banco-horas/cronometros',
          },
          {
            key: 'lancamento-atividades',
            label: 'Lançamento de Atividades',
            path: '/administrativo/banco-horas/lancamento',
          },
        ],
      },
      {
        key: 'controladoria',
        label: 'Controladoria',
        children: [
          {
            key: 'tarefas-consulta',
            label: 'Consulta Tarefas',
            path: '/administrativo/controladoria/tarefas-consulta',
          },
          {
            key: 'fluxo-tarefas',
            label: 'Fluxo de Tarefas',
            path: '/administrativo/controladoria/fluxo-tarefas',
          },
          {
            key: 'quadro-atividades',
            label: 'Quadro de Atividades',
            path: '/administrativo/controladoria/quadro-atividades',
          },
          {
            key: 'kanban',
            label: 'Quadro Kanban',
            path: '/administrativo/controladoria/kanban',
          },
          {
            key: 'registro-tarefas',
            label: 'Registro de Tarefas',
            path: '/administrativo/controladoria/tarefas',
          },
        ],
      },
      {
        key: 'documentos',
        label: 'Documentos',
        children: [
          {
            key: 'docs-digitalizados',
            label: 'Documentos Digitalizados',
            path: '/administrativo/documentos/digitalizados',
          },
          {
            key: 'docs-registrados',
            label: 'Documentos Registrados',
            path: '/administrativo/documentos/registrados',
          },
          {
            key: 'editor-docs',
            label: 'Editor de Documentos',
            path: '/administrativo/documentos/editor',
          },
          {
            key: 'geracao-impressao',
            label: 'Geração para Impressão',
            path: '/administrativo/documentos/impressao',
          },
          {
            key: 'conf-folha',
            label: 'Configurações de Folha',
            path: '/administrativo/documentos/configuracoes-folha',
          },
        ],
      },
    ],
  },

  configuracoes: {
    label: 'Configurações / Integrações',
    icon: 'settings',
    children: [
      {
        key: 'controle-acesso',
        label: 'Controle de Acesso',
        path: '/administrativo/controladoria/acesso',
      },
    ],
  },

  tabelas: {
    label: 'Tabelas',
    icon: 'table2',
    children: [
      { key: 'areas', label: 'Áreas', path: '/tabelas/areas' },
      {
        key: 'assuntos-atendimento',
        label: 'Assuntos do Atendimento',
        path: '/tabelas/assuntos-atendimento',
      },
      {
        key: 'assuntos-tarefas',
        label: 'Assuntos de Tarefas',
        path: '/tabelas/assuntos-tarefas',
      },
      {
        key: 'autenticacao-2fa',
        label: 'Autenticação 2 Fatores',
        path: '/tabelas/autenticacao-2fa',
      },
      {
        key: 'centros-custos',
        label: 'Centros de Custos',
        path: '/tabelas/centros-custos',
      },
      { key: 'cfop', label: 'CFOP', path: '/tabelas/cfop' },
      {
        key: 'classe-processos',
        label: 'Classe de Processos',
        path: '/tabelas/classe-processos',
      },
      {
        key: 'class-advogados',
        label: 'Classif. de Advogados',
        path: '/tabelas/class-advogados',
      },
      {
        key: 'class-clientes',
        label: 'Classif. de Clientes',
        path: '/tabelas/class-clientes',
      },
      {
        key: 'class-processos',
        label: 'Classif. de Processos',
        path: '/tabelas/class-processos',
      },
      {
        key: 'class-tarefas',
        label: 'Classif. de Tarefas',
        path: '/tabelas/class-tarefas',
      },
      {
        key: 'class-financeiras',
        label: 'Classif. Financeiras',
        path: '/tabelas/class-financeiras',
      },
      {
        key: 'compromissos-prazos',
        label: 'Compromissos de Prazos',
        path: '/tabelas/compromissos-prazos',
      },
      { key: 'csosn', label: 'CSOSN', path: '/tabelas/csosn' },
      { key: 'cst-cofins', label: 'CST COFINS', path: '/tabelas/cst-cofins' },
      { key: 'cst-icms', label: 'CST ICMS', path: '/tabelas/cst-icms' },
      { key: 'cst-ipi', label: 'CST IPI', path: '/tabelas/cst-ipi' },
      { key: 'cst-pis', label: 'CST PIS', path: '/tabelas/cst-pis' },
      {
        key: 'especialidades-adv',
        label: 'Especialidades de Advogados',
        path: '/tabelas/especialidades-advogados',
      },
      {
        key: 'fases-acordo',
        label: 'Fases do Acordo',
        path: '/tabelas/fases-acordo',
      },
      {
        key: 'fases-processo',
        label: 'Fases de Processo',
        path: '/tabelas/fases-processo',
      },
      {
        key: 'grupos-clientes',
        label: 'Grupos de Clientes',
        path: '/tabelas/grupos-clientes',
      },
      {
        key: 'historico-padrao',
        label: 'Histórico Padrão',
        path: '/tabelas/historico-padrao',
      },
      {
        key: 'instrucoes-padronizadas',
        label: 'Instruções Padronizadas',
        path: '/tabelas/instrucoes-padronizadas',
      },
      {
        key: 'itens-cobranca',
        label: 'Itens para Cobrança',
        path: '/tabelas/itens-cobranca',
      },
      {
        key: 'just-cancelamento',
        label: 'Justif. de Cancelamento',
        path: '/tabelas/just-cancelamento',
      },
      {
        key: 'just-inutilizacao',
        label: 'Justif. de Inutilização',
        path: '/tabelas/just-inutilizacao',
      },
      { key: 'materias', label: 'Matérias', path: '/tabelas/materias' },
      {
        key: 'natureza-operacao',
        label: 'Natureza da Operação',
        path: '/tabelas/natureza-operacao',
      },
      {
        key: 'objeto-acao',
        label: 'Objeto da Ação',
        path: '/tabelas/objeto-acao',
      },
      {
        key: 'obs-padronizada',
        label: 'Observação Padronizada',
        path: '/tabelas/obs-padronizada',
      },
      {
        key: 'opcoes-pagamento',
        label: 'Opções de Pagamento',
        path: '/tabelas/opcoes-pagamento',
      },
      {
        key: 'orgao-julgador',
        label: 'Órgão Julgador',
        path: '/tabelas/orgao-julgador',
      },
      {
        key: 'origem-mercadorias',
        label: 'Origem de Mercadorias',
        path: '/tabelas/origem-mercadorias',
      },
      { key: 'profissoes', label: 'Profissões', path: '/tabelas/profissoes' },
      {
        key: 'qualificacoes',
        label: 'Qualificações',
        path: '/tabelas/qualificacoes',
      },
      {
        key: 'ramos-atividade',
        label: 'Ramos da Atividade',
        path: '/tabelas/ramos-atividade',
      },
      {
        key: 'ramos-direito',
        label: 'Ramos do Direito',
        path: '/tabelas/ramos-direito',
      },
      { key: 'relatores', label: 'Relatores', path: '/tabelas/relatores' },
      {
        key: 'situacoes-acordo',
        label: 'Situações do Acordo',
        path: '/tabelas/situacoes-acordo',
      },
      {
        key: 'situacoes-processo',
        label: 'Situações do Processo',
        path: '/tabelas/situacoes-processo',
      },
      {
        key: 'tab-honorarios',
        label: 'Tabela para Honorários',
        path: '/tabelas/tabela-honorarios',
      },
      {
        key: 'tarefas-financeiras',
        label: 'Tarefas Financeiras',
        path: '/tabelas/tarefas-financeiras',
      },
      {
        key: 'tipos-acao',
        label: 'Tipos de Ação',
        path: '/tabelas/tipos-acao',
      },
      {
        key: 'tipos-abono',
        label: 'Tipos de Abono',
        path: '/tabelas/tipos-abono',
      },
      {
        key: 'tipos-atendimento',
        label: 'Tipos de Atendimento',
        path: '/tabelas/tipos-atendimento',
      },
      {
        key: 'tipos-audiencia',
        label: 'Tipos de Audiência',
        path: '/tabelas/tipos-audiencia',
      },
      {
        key: 'tipos-cobranca',
        label: 'Tipos de Cobrança',
        path: '/tabelas/tipos-cobranca',
      },
      {
        key: 'tipos-compromisso',
        label: 'Tipos de Compromisso',
        path: '/tabelas/tipos-compromisso',
      },
      {
        key: 'tipos-contato',
        label: 'Tipos de Contato',
        path: '/tabelas/tipos-contato',
      },
      {
        key: 'tipos-contrato',
        label: 'Tipos de Contrato',
        path: '/tabelas/tipos-contrato',
      },
      {
        key: 'tipos-documento',
        label: 'Tipos de Documento',
        path: '/tabelas/tipos-documento',
      },
      {
        key: 'tipos-execucao',
        label: 'Tipos de Execução',
        path: '/tabelas/tipos-execucao',
      },
      {
        key: 'tipos-movimento',
        label: 'Tipos de Movimento',
        path: '/tabelas/tipos-movimento',
      },
      {
        key: 'tipos-tarefa',
        label: 'Tipos de Tarefa',
        path: '/tabelas/tipos-tarefa',
      },
      {
        key: 'tipos-sentenca',
        label: 'Tipos de Sentença',
        path: '/tabelas/tipos-sentenca',
      },
      {
        key: 'tratamentos',
        label: 'Tratamentos',
        path: '/tabelas/tratamentos',
      },
    ],
  },

  whatsapp: {
    label: 'Integração WhatsApp',
    icon: 'message-circle',
    children: [
      {
        key: 'whatsapp-config',
        label: 'Configurar WhatsApp',
        path: '/whatsapp/config',
      },
      {
        key: 'whatsapp-historico',
        label: 'Histórico de Mensagens',
        path: '/whatsapp/historico',
      },
    ],
  },

  ia: {
    label: 'Inteligência Artificial',
    icon: 'brain',
    children: [
      { key: 'ia-chatgpt', label: 'Configurar ChatGPT', path: '/ia/chatgpt' },
      {
        key: 'ia-gemini',
        label: 'Configurar Google Gemini',
        path: '/ia/gemini',
      },
      { key: 'ia-claude', label: 'Configurar Claude IA', path: '/ia/claude' },
    ],
  },
};

// ─── Flat path lookup (key → {path, featureKey}) ──────────────────────────────
// Built once at startup from MODULE_MENU so dynamic sections can resolve paths.

const ALL_PATHS = new Map<string, { path: string; featureKey?: string }>();
// Canonical label map (key → label from MODULE_MENU) — used for label-mismatch tolerance
const CANONICAL_LABEL = new Map<string, string>();
for (const moduleDef of Object.values(MODULE_MENU)) {
  if (moduleDef.children) {
    for (const child of moduleDef.children) {
      ALL_PATHS.set(child.key, {
        path: child.path,
        featureKey: child.featureKey,
      });
      CANONICAL_LABEL.set(child.key, child.label);
    }
  }
  if (moduleDef.subGroups) {
    for (const sg of moduleDef.subGroups) {
      for (const child of sg.children) {
        ALL_PATHS.set(child.key, {
          path: child.path,
          featureKey: child.featureKey,
        });
        CANONICAL_LABEL.set(child.key, child.label);
      }
    }
  }
}

// Shared sections (shown to all contracted clients, items filtered by sistemas flags)
const SHARED_SECTIONS = ['cadastros', 'configuracoes', 'tabelas'] as const;

/** Chaves dos itens dos menus genéricos (usado para conferir os @MenuItemKeys das rotas). */
export const SHARED_MENU_ITEM_KEYS: ReadonlySet<string> = new Set(
  SHARED_SECTIONS.flatMap((secao) =>
    (MODULE_MENU[secao]?.children ?? []).map((c) => c.key),
  ),
);

// Module sections in display order (shown if contracted)
const MODULE_SECTION_ORDER = [
  'administrativo',
  'financeiro',
  'juridico',
  'whatsapp',
  'ia',
] as const;

// ─── Service ──────────────────────────────────────────────────────────────────

@Injectable()
export class MenuService {
  constructor(
    @InjectRepository(TenantModuleEntity)
    private readonly moduleRepo: Repository<TenantModuleEntity>,
    @InjectRepository(TenantFeatureEntity)
    private readonly featureRepo: Repository<TenantFeatureEntity>,
    @InjectRepository(PermissionEntity)
    private readonly permissionRepo: Repository<PermissionEntity>,
    @InjectRepository(UserEntity)
    private readonly userRepo: Repository<UserEntity>,
    private readonly sistemaConfigService: SistemaConfigService,
  ) {}

  async getMenu(currentUser: JwtPayload) {
    if (currentUser.isMasterTenant) {
      return {
        userType: currentUser.userType,
        isMasterTenant: true,
        items: MASTER_MENU,
      };
    }

    const tenantId = tenantIdOf(currentUser);

    const [activeModules, activeFeatures, user] = await Promise.all([
      this.moduleRepo.find({ where: { tenantId, isActive: true } }),
      this.featureRepo.find({ where: { tenantId, isActive: true } }),
      this.userRepo.findOne({ where: { id: currentUser.sub } }),
    ]);

    const activeModuleCodes = new Set(
      activeModules.map((m) => m.moduleCode as string),
    );
    const activeFeatureKeys = new Set(activeFeatures.map((f) => f.featureKey));

    // Restrição por modulosAcesso: se o usuário tem itens definidos, exibir apenas eles
    const modulosAcessoMap = new Map<string, Set<string>>();
    if (
      user?.modulosAcesso &&
      Array.isArray(user.modulosAcesso) &&
      (user.modulosAcesso as any[]).length > 0
    ) {
      for (const entry of user.modulosAcesso as unknown as {
        modulo: string;
        funcao: string;
      }[]) {
        if (!modulosAcessoMap.has(entry.modulo))
          modulosAcessoMap.set(entry.modulo, new Set());
        modulosAcessoMap.get(entry.modulo)!.add(entry.funcao);
      }
    }
    const hasModulosRestriction = modulosAcessoMap.size > 0;

    let permissions: PermissionEntity[] = [];
    if (user?.perfilId) {
      permissions = await this.permissionRepo.find({
        where: { profileId: user.perfilId },
      });
    }
    const permissionMap = new Map<string, PermissionEntity>();
    for (const p of permissions) {
      permissionMap.set(p.moduleCode, p);
    }

    // Controller, ou gerente sem perfil, enxerga tudo o que o cliente contratou.
    // Usa o cadastro atual do usuário (não o token) para o tipo e o perfil.
    const fullAccess = hasFullAccess({
      isController: currentUser.isController || !!user?.isController,
      userType: user?.tipo ?? currentUser.userType,
      perfilId: user ? user.perfilId : currentUser.perfilId,
    });

    const passesFeatureAndPermission = (
      key: string,
      featureKey?: string,
    ): boolean => {
      if (featureKey && !activeFeatureKeys.has(featureKey)) return false;
      if (fullAccess) return true;
      return !!permissionMap.get(key)?.canView;
    };

    const buildPermissions = (key: string) => {
      const perm = permissionMap.get(key);
      const ctrl = fullAccess;
      return {
        canView: ctrl || (perm?.canView ?? false),
        canCreate: ctrl || (perm?.canCreate ?? false),
        canEdit: ctrl || (perm?.canEdit ?? false),
        canDelete: ctrl || (perm?.canDelete ?? false),
      };
    };

    const toMenuItem = (key: string, label: string, path: string) => ({
      key,
      label,
      path,
      permissions: buildPermissions(key),
    });

    // Load saved "Menu do Sistema" config
    const savedConfig = (await this.sistemaConfigService.get(
      'menu-sistema',
    )) as SavedMenuState | null;
    const hasConfig =
      savedConfig != null && Object.keys(savedConfig).length > 0;

    const items: any[] = [
      { key: 'inicio', label: 'Início', icon: 'home', path: '/dashboard' },
    ];

    if (!hasConfig) {
      // No config yet → fall back to showing all MODULE_MENU items for contracted modules
      return this.buildFallbackMenu(
        currentUser,
        activeModuleCodes,
        activeFeatureKeys,
        permissionMap,
        passesFeatureAndPermission,
        buildPermissions,
        toMenuItem,
        modulosAcessoMap,
      );
    }

    // ── Cadastros (shared, filtered by sistemas flags) ────────────────────────
    const allowedCadastros = hasModulosRestriction
      ? (modulosAcessoMap.get('cadastros') ?? null)
      : null;
    let cadastrosItems: any[] = [];
    if (!hasModulosRestriction || allowedCadastros) {
      if (hasModulosRestriction && allowedCadastros) {
        // modulosAcesso ativo: incluir apenas os itens autorizados, sem checar permissão de perfil
        const sectionItems = savedConfig['cadastros'] ?? [];
        for (const item of sectionItems) {
          const sistemas = item.sistemas ?? [];
          if (
            sistemas.length === 0 ||
            !sistemas.some((s) => activeModuleCodes.has(s))
          )
            continue;
          const pathDef = ALL_PATHS.get(item.key);
          if (!pathDef) continue;
          if (pathDef.featureKey && !activeFeatureKeys.has(pathDef.featureKey))
            continue;
          if (
            !allowedCadastros.has(item.label) &&
            !allowedCadastros.has(CANONICAL_LABEL.get(item.key) ?? '')
          )
            continue;
          cadastrosItems.push(toMenuItem(item.key, item.label, pathDef.path));
        }
      } else {
        cadastrosItems = this.buildSharedSection(
          savedConfig,
          'cadastros',
          activeModuleCodes,
          activeFeatureKeys,
          passesFeatureAndPermission,
          toMenuItem,
        );
      }
    }
    if (cadastrosItems.length > 0) {
      items.push({
        key: 'cadastros',
        label: 'Cadastros',
        icon: 'users',
        children: cadastrosItems,
      });
    }

    // ── Module sections (full content if contracted) ───────────────────────────
    for (const code of MODULE_SECTION_ORDER) {
      if (!activeModuleCodes.has(code)) continue;
      // Se o usuário tem restrição de módulos e este módulo não está na lista, pula
      if (hasModulosRestriction && !modulosAcessoMap.has(code)) continue;

      const sectionItems: SavedMenuItem[] = savedConfig[code] ?? [];
      if (sectionItems.length === 0) continue;

      const moduleDef = MODULE_MENU[code];
      if (!moduleDef) continue;

      const allowedFuncoes = hasModulosRestriction
        ? (modulosAcessoMap.get(code) ?? new Set<string>())
        : null;

      // Verifica se o item está na lista de funções permitidas, tolerando divergência de label
      // (compara contra o label salvo na config E contra o label canônico do MODULE_MENU)
      const isItemAllowed = (itemKey: string, itemLabel: string): boolean => {
        if (!allowedFuncoes) return true;
        return (
          allowedFuncoes.has(itemLabel) ||
          allowedFuncoes.has(CANONICAL_LABEL.get(itemKey) ?? '')
        );
      };

      // Quando modulosAcesso está ativo e autoriza o item, pula a checagem de permissão de perfil
      // (mantém apenas checagem de featureKey do tenant)
      const passesForItem = (
        itemKey: string,
        featureKey?: string,
        itemAllowed = false,
      ): boolean => {
        if (itemAllowed && hasModulosRestriction) {
          return !featureKey || activeFeatureKeys.has(featureKey);
        }
        return passesFeatureAndPermission(itemKey, featureKey);
      };

      if (moduleDef.subGroups) {
        // Reconstruct subgroups from saved config's `subgroup` field on each item
        const sgMap = new Map<
          string,
          { key: string; label: string; children: any[] }
        >();
        for (const item of sectionItems) {
          const pathDef = ALL_PATHS.get(item.key);
          if (!pathDef) continue;
          const allowed = isItemAllowed(item.key, item.label);
          if (!allowed) continue;
          if (!passesForItem(item.key, pathDef.featureKey, allowed)) continue;
          const label = item.subgroup ?? 'Geral';
          if (!sgMap.has(label)) {
            sgMap.set(label, {
              key: label.toLowerCase().replace(/[\s/]+/g, '-'),
              label,
              children: [],
            });
          }
          sgMap
            .get(label)!
            .children.push(toMenuItem(item.key, item.label, pathDef.path));
        }
        const subGroups = Array.from(sgMap.values()).filter(
          (sg) => sg.children.length > 0,
        );
        if (subGroups.length > 0) {
          items.push({
            key: code,
            label: moduleDef.label,
            icon: moduleDef.icon,
            moduleCode: code,
            subGroups,
          });
        }
      } else {
        // Flat children
        const children: any[] = [];
        for (const item of sectionItems) {
          const pathDef = ALL_PATHS.get(item.key);
          if (!pathDef) continue;
          const allowed = isItemAllowed(item.key, item.label);
          if (!allowed) continue;
          if (!passesForItem(item.key, pathDef.featureKey, allowed)) continue;
          children.push(toMenuItem(item.key, item.label, pathDef.path));
        }
        if (children.length > 0) {
          items.push({
            key: code,
            label: moduleDef.label,
            icon: moduleDef.icon,
            moduleCode: code,
            children,
          });
        }
      }
    }

    // ── Configurações / Integrações (shared, filtered by sistemas flags) ───────
    const configItems = this.buildSharedSection(
      savedConfig,
      'configuracoes',
      activeModuleCodes,
      activeFeatureKeys,
      passesFeatureAndPermission,
      toMenuItem,
    );
    if (configItems.length > 0) {
      items.push({
        key: 'configuracoes',
        label: 'Configurações / Integrações',
        icon: 'settings',
        children: configItems,
      });
    }

    // ── Tabelas (shared, filtered by sistemas flags) ───────────────────────────
    const tabelasItems = this.buildSharedSection(
      savedConfig,
      'tabelas',
      activeModuleCodes,
      activeFeatureKeys,
      passesFeatureAndPermission,
      toMenuItem,
    );
    if (tabelasItems.length > 0) {
      items.push({
        key: 'tabelas',
        label: 'Tabelas',
        icon: 'table2',
        children: tabelasItems,
      });
    }

    return { userType: currentUser.userType, isMasterTenant: false, items };
  }

  // Filters items in a shared section by the client's contracted modules.
  // Items with no sistemas flags are hidden (not yet configured by admin).
  // Items whose sistemas overlap the contracted modules are included.
  private buildSharedSection(
    savedConfig: SavedMenuState,
    secao: string,
    activeModuleCodes: Set<string>,
    activeFeatureKeys: Set<string>,
    passesFeatureAndPermission: (key: string, featureKey?: string) => boolean,
    toMenuItem: (key: string, label: string, path: string) => any,
  ): any[] {
    const sectionItems = savedConfig[secao] ?? [];
    const result: any[] = [];
    for (const item of sectionItems) {
      const sistemas = item.sistemas ?? [];
      // Must be assigned to at least one system and overlap with contracted modules
      if (
        sistemas.length === 0 ||
        !sistemas.some((s) => activeModuleCodes.has(s))
      )
        continue;
      const pathDef = ALL_PATHS.get(item.key);
      if (!pathDef) continue;
      if (!passesFeatureAndPermission(item.key, pathDef.featureKey)) continue;
      result.push(toMenuItem(item.key, item.label, pathDef.path));
    }
    return result;
  }

  // Fallback when no menu config saved: show all MODULE_MENU items for contracted modules
  private buildFallbackMenu(
    currentUser: JwtPayload,
    activeModuleCodes: Set<string>,
    activeFeatureKeys: Set<string>,
    permissionMap: Map<string, PermissionEntity>,
    passesFeatureAndPermission: (key: string, featureKey?: string) => boolean,
    buildPermissions: (key: string) => any,
    toMenuItem: (key: string, label: string, path: string) => any,
    modulosAcessoMap: Map<string, Set<string>> = new Map(),
  ) {
    const hasModulosRestriction = modulosAcessoMap.size > 0;

    const mapChild = (child: MenuItemDef) => ({
      key: child.key,
      label: child.label,
      path: child.path,
      permissions: buildPermissions(child.key),
    });

    const filterChild = (child: MenuItemDef) =>
      passesFeatureAndPermission(child.key, child.featureKey);

    const items: any[] = [
      { key: 'inicio', label: 'Início', icon: 'home', path: '/dashboard' },
    ];

    // Shared sections shown in full (fallback: no sistemas filtering)
    // Helper: verifica se child está na lista de funções permitidas (label ou label canônico)
    const isChildAllowed = (
      allowed: Set<string> | null,
      child: MenuItemDef,
    ): boolean => {
      if (!allowed) return true;
      return (
        allowed.has(child.label) ||
        allowed.has(CANONICAL_LABEL.get(child.key) ?? '')
      );
    };

    // Quando modulosAcesso autoriza o item, pula verificação de canView (mantém featureKey)
    const filterChildWithBypass = (
      allowed: Set<string> | null,
      child: MenuItemDef,
    ): boolean => {
      if (allowed && hasModulosRestriction) {
        return !child.featureKey || activeFeatureKeys.has(child.featureKey);
      }
      return filterChild(child);
    };

    const cadastrosDef = MODULE_MENU['cadastros'];
    if (cadastrosDef?.children) {
      const allowedCadastros = hasModulosRestriction
        ? (modulosAcessoMap.get('cadastros') ?? null)
        : null;
      if (!hasModulosRestriction || allowedCadastros) {
        const children = cadastrosDef.children
          .filter(
            (c) =>
              isChildAllowed(allowedCadastros, c) &&
              filterChildWithBypass(allowedCadastros, c),
          )
          .map(mapChild);
        if (children.length > 0) {
          items.push({
            key: 'cadastros',
            label: 'Cadastros',
            icon: 'users',
            children,
          });
        }
      }
    }

    // Module sections
    for (const code of MODULE_SECTION_ORDER) {
      if (!activeModuleCodes.has(code)) continue;
      if (hasModulosRestriction && !modulosAcessoMap.has(code)) continue;

      const moduleDef = MODULE_MENU[code];
      if (!moduleDef) continue;

      const allowedFuncoes = hasModulosRestriction
        ? (modulosAcessoMap.get(code) ?? new Set<string>())
        : null;

      if (moduleDef.children) {
        const children = moduleDef.children
          .filter(
            (c) =>
              isChildAllowed(allowedFuncoes, c) &&
              filterChildWithBypass(allowedFuncoes, c),
          )
          .map(mapChild);
        if (children.length > 0) {
          items.push({
            key: code,
            label: moduleDef.label,
            icon: moduleDef.icon,
            moduleCode: code,
            children,
          });
        }
      } else if (moduleDef.subGroups) {
        const subGroups = moduleDef.subGroups
          .map((sg) => {
            const sgChildren = sg.children
              .filter(
                (c) =>
                  isChildAllowed(allowedFuncoes, c) &&
                  filterChildWithBypass(allowedFuncoes, c),
              )
              .map(mapChild);
            return { key: sg.key, label: sg.label, children: sgChildren };
          })
          .filter((sg) => sg.children.length > 0);
        if (subGroups.length > 0) {
          items.push({
            key: code,
            label: moduleDef.label,
            icon: moduleDef.icon,
            moduleCode: code,
            subGroups,
          });
        }
      }
    }

    // Configurações/Integrações (fallback: show all)
    const configDef = MODULE_MENU['configuracoes'];
    if (configDef?.children) {
      const children = configDef.children.filter(filterChild).map(mapChild);
      if (children.length > 0) {
        items.push({
          key: 'configuracoes',
          label: 'Configurações / Integrações',
          icon: 'settings',
          children,
        });
      }
    }

    // Tabelas (fallback: show all)
    const tabelasDef = MODULE_MENU['tabelas'];
    if (tabelasDef?.children) {
      const children = tabelasDef.children.filter(filterChild).map(mapChild);
      if (children.length > 0) {
        items.push({
          key: 'tabelas',
          label: 'Tabelas',
          icon: 'table2',
          children,
        });
      }
    }

    return { userType: currentUser.userType, isMasterTenant: false, items };
  }
}
