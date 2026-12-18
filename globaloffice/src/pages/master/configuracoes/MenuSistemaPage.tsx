/*
 * MenuSistemaPage — editor visual drag-and-drop do menu do sistema
 * Rota: /configuracoes/menu-sistema (apenas master)
 *
 * Permite reorganizar os itens de menu arrastando entre seções.
 * Dados refletem MODULE_MENU do backend; alterações são locais (futuro: persistir via API).
 */

import React, { useState, useEffect, useCallback } from "react";
import { GripVertical, RotateCcw, Save, LayoutGrid } from "lucide-react";
import { btnPrimaryCls, btnSecondaryCls } from "../../../styles/form";
import { api } from "../../../services/api";
import { Toast } from "../../../components/common/Toast";

const CHAVE_CONFIG = "menu-sistema";

// ─── Tipos ────────────────────────────────────────────────────────────────────

type MenuItem = {
  key: string;
  label: string;
  subgroup?: string;
  sistemas?: string[]; // ['juridico', 'financeiro', 'administrativo']
};

type MenuState = Record<string, MenuItem[]>;

// Seções onde os checkboxes J/F/A aparecem
const SECOES_COM_SISTEMAS = new Set(["cadastros", "tabelas", "configuracoes"]);

const SISTEMAS_OPC = [
  { key: "juridico",       sigla: "J",   cor: "text-violet-600 border-violet-400 accent-violet-600" },
  { key: "financeiro",     sigla: "F",   cor: "text-emerald-600 border-emerald-400 accent-emerald-600" },
  { key: "administrativo", sigla: "A",   cor: "text-orange-500 border-orange-400 accent-orange-500" },
  { key: "whatsapp",       sigla: "W",   cor: "text-green-600 border-green-400 accent-green-600" },
];

// ─── Seções e cores ───────────────────────────────────────────────────────────

const SECOES = [
  { key: "cadastros",      label: "Cadastros",                    headerCls: "bg-blue-600 text-white",      bodyCls: "bg-blue-50/50 dark:bg-blue-900/10"    },
  { key: "juridico",       label: "Jurídico",                     headerCls: "bg-violet-600 text-white",    bodyCls: "bg-violet-50/50 dark:bg-violet-900/10" },
  { key: "financeiro",     label: "Financeiro",                   headerCls: "bg-emerald-600 text-white",   bodyCls: "bg-emerald-50/50 dark:bg-emerald-900/10"},
  { key: "administrativo", label: "Administrativo",               headerCls: "bg-orange-500 text-white",    bodyCls: "bg-orange-50/50 dark:bg-orange-900/10" },
  { key: "tabelas",        label: "Tabelas",                      headerCls: "bg-gray-600 text-white",      bodyCls: "bg-gray-50/50 dark:bg-gray-900/20"     },
  { key: "configuracoes",  label: "Configurações",                headerCls: "bg-yellow-600 text-white",    bodyCls: "bg-yellow-50/50 dark:bg-yellow-900/10" },
  { key: "whatsapp",       label: "WhatsApp",                     headerCls: "bg-green-600 text-white",     bodyCls: "bg-green-50/50 dark:bg-green-900/10"   },
  { key: "ia",             label: "Inteligência Artificial",      headerCls: "bg-pink-600 text-white",      bodyCls: "bg-pink-50/50 dark:bg-pink-900/10"     },
];

// ─── Dados iniciais (espelham MODULE_MENU do backend) ─────────────────────────

const MENU_INICIAL: MenuState = {
  cadastros: [
    { key: "advogados",          label: "Advogados" },
    { key: "advogado-contrario", label: "Advogado Contrário" },
    { key: "impostos",           label: "Impostos" },
    { key: "pessoas",            label: "Pessoas / Clientes" },
    { key: "produtos",           label: "Produtos" },
    { key: "servicos",           label: "Serviços" },
    { key: "taxas",              label: "Taxas" },
    { key: "smtp",               label: "Config. de SMTP" },
    { key: "consulta-pessoas",   label: "Consulta de Pessoas" },
    { key: "contas-financeiras", label: "Contas Financeiras" },
    { key: "empresas",           label: "Empresas" },
    { key: "escritorios",        label: "Escritórios" },
    { key: "estrutura-org",      label: "Estrutura Organizacional" },
    { key: "estrutura-dre",      label: "Estrutura DRE" },
    { key: "formas-pagamento",   label: "Formas de Pagamento" },
    { key: "grupos-economicos",  label: "Grupos Econômicos" },
    { key: "perfis",             label: "Perfis de Acesso" },
    { key: "plano-contas",       label: "Plano de Contas" },
    { key: "tabela-honorarios",  label: "Tabela de Honorários" },
    { key: "usuarios",           label: "Usuários" },
  ],

  juridico: [
    // Acordos de Pagamento
    { key: "acordos-cadastro",            label: "Cadastro de Acordos",        subgroup: "Acordos de Pagamento" },
    { key: "acordos-consulta",            label: "Consulta Acordos",           subgroup: "Acordos de Pagamento" },
    // Audiências
    { key: "audiencias-consulta",         label: "Consulta Audiências",        subgroup: "Audiências" },
    { key: "audiencias-registro",         label: "Registro de Audiências",     subgroup: "Audiências" },
    { key: "prepostos",                   label: "Cadastro de Prepostos",      subgroup: "Audiências" },
    // Cálculos
    { key: "atualizacao-monetaria",       label: "Atualização Monetária",      subgroup: "Cálculos" },
    // Cobranças / Execuções
    { key: "devedores-cadastro",          label: "Cadastro de Devedores",      subgroup: "Cobranças / Execuções" },
    { key: "devedores-consulta",          label: "Consulta Devedores",         subgroup: "Cobranças / Execuções" },
    { key: "gerar-peticao",              label: "Gerar Petição",              subgroup: "Cobranças / Execuções" },
    // Contrato Honorários
    { key: "contratos-honor-cadastro",    label: "Cadastro Cont. Honorários",  subgroup: "Contrato Honorários" },
    { key: "contratos-honor-consulta",    label: "Consulta Cont. Honorários",  subgroup: "Contrato Honorários" },
    { key: "contratos-honor-parcelas",    label: "Parcelas Cont. Honorários",  subgroup: "Contrato Honorários" },
    // Diários
    { key: "diarios-config",             label: "Configurações Diários",      subgroup: "Diários" },
    { key: "diarios-publicacoes",        label: "Consulta Publicações",       subgroup: "Diários" },
    { key: "diarios-destaques",          label: "Destaques nas Publicações",  subgroup: "Diários" },
    { key: "diarios-nomes",             label: "Nomes Credenciados",          subgroup: "Diários" },
    { key: "diarios-gestor",            label: "Gestor de Publicações",       subgroup: "Diários" },
    { key: "diarios-excecoes-orgaos",   label: "Exceções — Órgãos",          subgroup: "Diários" },
    { key: "diarios-excecoes-varas",    label: "Exceções — Varas",           subgroup: "Diários" },
    { key: "diarios-tarefas",           label: "Tarefas Vinc. Publicação",   subgroup: "Diários" },
    // Foros
    { key: "foros-cadastro",            label: "Cadastro de Foros",          subgroup: "Foros" },
    { key: "foros-consulta",            label: "Consulta Foros",             subgroup: "Foros" },
    // Jurisprudências
    { key: "jurisprudencias-pesquisa",  label: "Pesquisa Jurisprudências",   subgroup: "Jurisprudências" },
    { key: "jurisprudencias-registro",  label: "Registro Jurisprudências",   subgroup: "Jurisprudências" },
    // Processual
    { key: "anamnese",                  label: "Anamnese Jurídica",          subgroup: "Processual" },
    { key: "andamentos",                label: "Cadastro de Andamentos",     subgroup: "Processual" },
    { key: "prazos-cadastro",           label: "Cadastro de Prazos",         subgroup: "Processual" },
    { key: "processos-cadastro",        label: "Cadastro de Processos",      subgroup: "Processual" },
    { key: "prazos-consulta",           label: "Consulta Prazos Judiciais",  subgroup: "Processual" },
    { key: "processos-consulta",        label: "Consulta Processos",         subgroup: "Processual" },
    { key: "graficos",                  label: "Gráficos Judiciais",         subgroup: "Processual" },
    { key: "financeiro-juridico",       label: "Financeiro Jurídico",        subgroup: "Processual" },
    { key: "pasta-automatica",          label: "Pasta Automática",           subgroup: "Processual" },
    { key: "pre-participantes",         label: "Pré-participantes",          subgroup: "Processual" },
    { key: "tarefas-processo",          label: "Tarefas Vinc. Processo",     subgroup: "Processual" },
    { key: "rpv-precatorios",           label: "RPV / Precatórios",          subgroup: "Processual" },
  ],

  financeiro: [
    // Boletos
    { key: "boletos-remessa",       label: "Arquivo de Remessa",        subgroup: "Boletos" },
    { key: "boletos-retorno",       label: "Arquivo de Retorno",        subgroup: "Boletos" },
    { key: "boletos-cadastro",      label: "Cadastro de Boletos",       subgroup: "Boletos" },
    { key: "boletos-consulta",      label: "Consulta Boletos",          subgroup: "Boletos" },
    // Comissões
    { key: "comissoes-consulta",    label: "Consulta Comissões",        subgroup: "Comissões" },
    { key: "comissoes-controle",    label: "Controle de Comissões",     subgroup: "Comissões" },
    // Configurações
    { key: "config-boletos",        label: "Configurar Boletos",        subgroup: "Configurações" },
    { key: "config-comissoes",      label: "Configurar Comissões",      subgroup: "Configurações" },
    { key: "config-nfe",            label: "Configurar NFe",            subgroup: "Configurações" },
    { key: "config-nfse",           label: "Configurar NFSe",           subgroup: "Configurações" },
    { key: "config-cobranca",       label: "Config. Gestão Cobrança",   subgroup: "Configurações" },
    { key: "modelos-notas",         label: "Modelos de Notas",          subgroup: "Configurações" },
    { key: "padrao-receitas",       label: "Padrão para Receitas",      subgroup: "Configurações" },
    // Contas
    { key: "conciliacao",           label: "Conciliação Bancária",      subgroup: "Contas" },
    { key: "contas-movimentacao",   label: "Movimentação de Contas",    subgroup: "Contas" },
    // Contratos
    { key: "contratos-cadastro",    label: "Cadastro de Contratos",     subgroup: "Contratos" },
    { key: "contratos-consulta",    label: "Consulta Contratos",        subgroup: "Contratos" },
    { key: "titulos-cobranca",      label: "Títulos de Cobrança",       subgroup: "Contratos" },
    // Acesso Direto (itens soltos, sem subgrupo)
    { key: "dre",                   label: "Consulta DRE" },
    { key: "fluxo-caixa",           label: "Consulta Fluxo de Caixa" },
    { key: "propostas",             label: "Controle de Propostas" },
    // Despesas
    { key: "despesas-consulta",     label: "Consulta Despesas",         subgroup: "Despesas" },
    { key: "despesas-lancamento",   label: "Lançamento Despesas",       subgroup: "Despesas" },
    // Estoque
    { key: "estoque-consulta",      label: "Consulta Estoque",          subgroup: "Estoque" },
    { key: "estoque-movimentacao",  label: "Movimentação de Estoque",   subgroup: "Estoque" },
    // Gestão de Cobrança
    { key: "cobranca-unidades",     label: "Cadastro de Unidades",      subgroup: "Gestão de Cobrança" },
    { key: "cobranca-importacao",   label: "Importação Excel",          subgroup: "Gestão de Cobrança" },
    { key: "cobranca-registros",    label: "Registros de Cobrança",     subgroup: "Gestão de Cobrança" },
    { key: "cobranca-relatorios",   label: "Relatórios da Cobrança",    subgroup: "Gestão de Cobrança" },
    { key: "cobranca-textos",       label: "Textos para Notificações",  subgroup: "Gestão de Cobrança" },
    // NFSe
    { key: "nfse-xml-contador",     label: "Enviar XML Contador",       subgroup: "NFSe" },
    { key: "nfse-importacao",       label: "Importação do XML",         subgroup: "NFSe" },
    { key: "nfse-status",           label: "Status do Serviço",         subgroup: "NFSe" },
    // Rascunho
    { key: "rascunho-consulta",     label: "Consulta Rascunhos",        subgroup: "Rascunho" },
    { key: "rascunho-lancamento",   label: "Lançamento Rascunhos",      subgroup: "Rascunho" },
    // Receitas
    { key: "receitas-consulta",     label: "Consulta Receitas",         subgroup: "Receitas" },
    { key: "receitas-lancamento",   label: "Lançamento Receitas",       subgroup: "Receitas" },
  ],

  administrativo: [
    // Agendas
    { key: "agenda-atendimento",    label: "Agenda do Atendimento",      subgroup: "Agendas" },
    { key: "agenda-geral",          label: "Agenda Geral",               subgroup: "Agendas" },
    { key: "calendario",            label: "Calendário",                 subgroup: "Agendas" },
    { key: "consulta-calendario",   label: "Consulta Calendário Geral",  subgroup: "Agendas" },
    { key: "registro-eventos",      label: "Registro de Eventos",        subgroup: "Agendas" },
    // Atendimento
    { key: "consulta-atendimento",  label: "Consulta Atendimento",       subgroup: "Atendimento" },
    { key: "registro-atendimento",  label: "Registro e Acompanhamento",  subgroup: "Atendimento" },
    // Banco de Horas
    { key: "banco-horas-consulta",  label: "Consulta Banco de Horas",    subgroup: "Banco de Horas" },
    { key: "cronometros",           label: "Cronômetros",                subgroup: "Banco de Horas" },
    { key: "lancamento-atividades", label: "Lançamento de Atividades",   subgroup: "Banco de Horas" },
    // Controladoria
    { key: "tarefas-consulta",      label: "Consulta Tarefas",           subgroup: "Controladoria" },
    { key: "painel-gestor",         label: "Painel do Gestor",           subgroup: "Controladoria" },
    { key: "fluxo-tarefas",         label: "Fluxo de Tarefas",           subgroup: "Controladoria" },
    { key: "quadro-atividades",     label: "Quadro de Atividades",       subgroup: "Controladoria" },
    { key: "kanban",                label: "Quadro Kanban",              subgroup: "Controladoria" },
    { key: "registro-tarefas",      label: "Registro de Tarefas",        subgroup: "Controladoria" },
    // CRM (módulo exclusivo)
    { key: "crm-leads",             label: "Leads e CRM",                subgroup: "CRM" },
    { key: "crm-redes",             label: "Redes Sociais",              subgroup: "CRM" },
    { key: "crm-mensagens",         label: "Mensagens Padrão",           subgroup: "CRM" },
    // Controle de Ponto
    { key: "ponto-consulta",        label: "Consulta Ponto",             subgroup: "Controle de Ponto" },
    { key: "ponto-ajustes",         label: "Ajustes e Abonos",           subgroup: "Controle de Ponto" },
    { key: "grade-horarios",        label: "Grade de Horários",          subgroup: "Controle de Ponto" },
    { key: "ponto-config",          label: "Configurações de Ponto",     subgroup: "Controle de Ponto" },
    // Documentos
    { key: "docs-digitalizados",    label: "Documentos Digitalizados",   subgroup: "Documentos" },
    { key: "docs-registrados",      label: "Documentos Registrados",     subgroup: "Documentos" },
    { key: "editor-docs",           label: "Editor de Documentos",       subgroup: "Documentos" },
    { key: "geracao-impressao",     label: "Geração para Impressão",     subgroup: "Documentos" },
  ],

  tabelas: [
    { key: "areas",                  label: "Áreas" },
    { key: "assuntos-atendimento",   label: "Assuntos do Atendimento" },
    { key: "assuntos-tarefas",       label: "Assuntos de Tarefas" },
    { key: "autenticacao-2fa",       label: "Autenticação 2 Fatores" },
    { key: "centros-custos",         label: "Centros de Custos" },
    { key: "cfop",                   label: "CFOP" },
    { key: "classe-processos",       label: "Classe de Processos" },
    { key: "class-advogados",        label: "Classif. de Advogados" },
    { key: "class-clientes",         label: "Classif. de Clientes" },
    { key: "class-processos",        label: "Classif. de Processos" },
    { key: "class-tarefas",          label: "Classif. de Tarefas" },
    { key: "class-financeiras",      label: "Classif. Financeiras" },
    { key: "compromissos-prazos",    label: "Compromissos de Prazos" },
    { key: "csosn",                  label: "CSOSN" },
    { key: "cst-cofins",             label: "CST COFINS" },
    { key: "cst-icms",               label: "CST ICMS" },
    { key: "cst-ipi",                label: "CST IPI" },
    { key: "cst-pis",                label: "CST PIS" },
    { key: "especialidades-adv",     label: "Especialidades de Advogados" },
    { key: "fases-acordo",           label: "Fases do Acordo" },
    { key: "fases-processo",         label: "Fases de Processo" },
    { key: "grupos-clientes",        label: "Grupos de Clientes" },
    { key: "historico-padrao",       label: "Histórico Padrão" },
    { key: "instrucoes-padronizadas",label: "Instruções Padronizadas" },
    { key: "itens-cobranca",         label: "Itens para Cobrança" },
    { key: "just-cancelamento",      label: "Justif. de Cancelamento" },
    { key: "just-inutilizacao",      label: "Justif. de Inutilização" },
    { key: "materias",               label: "Matérias" },
    { key: "natureza-operacao",      label: "Natureza da Operação" },
    { key: "objeto-acao",            label: "Objeto da Ação" },
    { key: "obs-padronizada",        label: "Observação Padronizada" },
    { key: "opcoes-pagamento",       label: "Opções de Pagamento" },
    { key: "orgao-julgador",         label: "Órgão Julgador" },
    { key: "origem-mercadorias",     label: "Origem de Mercadorias" },
    { key: "profissoes",             label: "Profissões" },
    { key: "qualificacoes",          label: "Qualificações" },
    { key: "ramos-atividade",        label: "Ramos da Atividade" },
    { key: "ramos-direito",          label: "Ramos do Direito" },
    { key: "relatores",              label: "Relatores" },
    { key: "situacoes-acordo",       label: "Situações do Acordo" },
    { key: "situacoes-processo",     label: "Situações do Processo" },
    { key: "tab-honorarios",         label: "Tabela para Honorários" },
    { key: "tarefas-financeiras",    label: "Tarefas Financeiras" },
    { key: "tipos-acao",             label: "Tipos de Ação" },
    { key: "tipos-abono",            label: "Tipos de Abono" },
    { key: "tipos-atendimento",      label: "Tipos de Atendimento" },
    { key: "tipos-audiencia",        label: "Tipos de Audiência" },
    { key: "tipos-cobranca",         label: "Tipos de Cobrança" },
    { key: "tipo-operacao",          label: "Tipo de Operação" },
    { key: "tipos-compromisso",      label: "Tipos de Compromisso" },
    { key: "tipos-contato",          label: "Tipos de Contato" },
    { key: "tipos-contrato",         label: "Tipos de Contrato" },
    { key: "tipos-documento",        label: "Tipos de Documento" },
    { key: "tipos-execucao",         label: "Tipos de Execução" },
    { key: "tipos-movimento",        label: "Tipos de Movimento" },
    { key: "tipos-tarefa",           label: "Tipos de Tarefa" },
    { key: "tipos-sentenca",         label: "Tipos de Sentença" },
    { key: "tratamentos",            label: "Tratamentos" },
  ],

  configuracoes: [
    { key: "controle-acesso",       label: "Controle de Acesso" },
    { key: "config-asaas",          label: "Configurar ASAAS",          subgroup: "Configurações", sistemas: ["financeiro"] },
    { key: "zoom-config",           label: "Configurar ZOOM",           sistemas: ["administrativo"] },
  ],

  whatsapp: [
    { key: "whatsapp-config",    label: "Configurar WhatsApp" },
    { key: "whatsapp-historico", label: "Histórico de Mensagens" },
  ],

  ia: [
    { key: "ia-chatgpt", label: "Configurar ChatGPT",       subgroup: "IA" },
    { key: "ia-gemini",  label: "Configurar Google Gemini", subgroup: "IA" },
    { key: "ia-claude",  label: "Configurar Claude IA",     subgroup: "IA" },
  ],
};

// ─── Componente ───────────────────────────────────────────────────────────────

type ToastState = { type: "success" | "error"; msg: string };

const MenuSistemaPage: React.FC = () => {
  const [menuState, setMenuState] = useState<MenuState>(MENU_INICIAL);
  const [dragging, setDragging] = useState<{ item: MenuItem; fromSection: string } | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  // ── Drag handlers ────────────────────────────────────────────────────────────

  const onDragStart = (e: React.DragEvent, item: MenuItem, fromSection: string) => {
    setDragging({ item, fromSection });
    e.dataTransfer.effectAllowed = "move";
    // ghost text
    const ghost = document.createElement("div");
    ghost.textContent = item.label;
    ghost.className = "text-xs px-2 py-1 bg-white rounded shadow border border-gray-200";
    ghost.style.position = "absolute";
    ghost.style.top = "-999px";
    document.body.appendChild(ghost);
    e.dataTransfer.setDragImage(ghost, 0, 0);
    setTimeout(() => ghost.remove(), 0);
  };

  const onDragOver = (e: React.DragEvent, toSection: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dropTarget !== toSection) setDropTarget(toSection);
  };

  const onDrop = (e: React.DragEvent, toSection: string) => {
    e.preventDefault();
    if (!dragging) return;
    if (dragging.fromSection !== toSection) {
      setMenuState((prev) => ({
        ...prev,
        [dragging.fromSection]: prev[dragging.fromSection].filter((i) => i.key !== dragging.item.key),
        [toSection]: [...(prev[toSection] ?? []), { ...dragging.item }],
      }));
    }
    setDragging(null);
    setDropTarget(null);
  };

  const onDragEnd = () => {
    setDragging(null);
    setDropTarget(null);
  };

  const toggleSistema = (secao: string, itemKey: string, sistema: string) => {
    setMenuState((prev) => ({
      ...prev,
      [secao]: (prev[secao] ?? []).map((item) =>
        item.key !== itemKey
          ? item
          : {
              ...item,
              sistemas: (item.sistemas ?? []).includes(sistema)
                ? (item.sistemas ?? []).filter((s) => s !== sistema)
                : [...(item.sistemas ?? []), sistema],
            },
      ),
    }));
  };

  // Carregar configuração salva ao abrir a tela
  const carregar = useCallback(async () => {
    try {
      const res = await api.get(`/v1/sistema-config/${CHAVE_CONFIG}`);
      const data = res.data?.data;
      if (data && typeof data === "object" && Object.keys(data).length > 0) {
        setMenuState(data as MenuState);
      }
    } catch {
      // sem config salva: usa MENU_INICIAL
    }
  }, []);

  useEffect(() => { carregar(); }, [carregar]);

  const mostrarToast = (type: "success" | "error", msg: string, ms = 4000) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), ms);
  };

  const resetar = async () => {
    setMenuState(MENU_INICIAL);
    mostrarToast("success", "Menu restaurado para o padrão do sistema.");
  };

  const salvar = async () => {
    setSalvando(true);
    try {
      await api.put(`/v1/sistema-config/${CHAVE_CONFIG}`, menuState);
      mostrarToast("success", "Configuração do menu salva com sucesso!");
    } catch {
      mostrarToast("error", "Erro ao salvar. Tente novamente.");
    } finally {
      setSalvando(false);
    }
  };

  // ── Render ───────────────────────────────────────────────────────────────────

  return (
    <div className="flex flex-col h-full">
      {/* Toast padrão do sistema — aparece no canto inferior direito */}
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      {/* Header */}
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white flex items-center gap-2">
            <LayoutGrid size={22} className="text-brand-600" />
            Menu do Sistema
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            Arraste os itens entre as seções para reorganizar o menu
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button type="button" onClick={resetar} className={btnSecondaryCls}>
            <RotateCcw size={15} />
            Restaurar
          </button>
          <button type="button" onClick={salvar} disabled={salvando} className={btnPrimaryCls}>
            <Save size={15} />
            {salvando ? "Gravando..." : "Gravar"}
          </button>
        </div>
      </div>

      {/* Kanban board */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4 pb-6">
        {SECOES.map((secao) => {
          const items = menuState[secao.key] ?? [];
          const isOver = dropTarget === secao.key && dragging?.fromSection !== secao.key;

          // Agrupar por subgroup
          const subgroups: Record<string, MenuItem[]> = {};
          const semSubgrupo: MenuItem[] = [];
          for (const item of items) {
            if (item.subgroup) {
              if (!subgroups[item.subgroup]) subgroups[item.subgroup] = [];
              subgroups[item.subgroup].push(item);
            } else {
              semSubgrupo.push(item);
            }
          }

          return (
            <div
              key={secao.key}
              onDragOver={(e) => onDragOver(e, secao.key)}
              onDrop={(e) => onDrop(e, secao.key)}
              onDragLeave={() => setDropTarget(null)}
              className={`
                flex flex-col rounded-2xl border-2 transition-all
                ${isOver
                  ? "border-brand-400 shadow-lg shadow-brand-100 dark:shadow-brand-900/30 scale-[1.01]"
                  : "border-transparent"}
                bg-white dark:bg-gray-800 shadow-sm
              `}
            >
              {/* Cabeçalho da seção */}
              <div className={`${secao.headerCls} px-4 py-3 rounded-t-2xl flex items-center justify-between`}>
                <span className="text-sm font-semibold">{secao.label}</span>
                <span className="text-xs opacity-75 font-medium">{items.length} item{items.length !== 1 ? "s" : ""}</span>
              </div>

              {/* Lista de itens */}
              <div className={`flex-1 p-3 rounded-b-2xl min-h-[80px] ${secao.bodyCls} ${isOver ? "opacity-80" : ""}`}>
                {items.length === 0 && (
                  <div className="flex items-center justify-center h-16 text-xs text-gray-400 dark:text-gray-600 border-2 border-dashed border-gray-200 dark:border-gray-700 rounded-xl">
                    Arraste itens para cá
                  </div>
                )}

                {/* Itens sem subgrupo */}
                <div className="flex flex-col gap-1">
                  {semSubgrupo.map((item) => (
                    <ItemCard
                      key={item.key}
                      item={item}
                      fromSection={secao.key}
                      isDragging={dragging?.item.key === item.key}
                      showSistemas={SECOES_COM_SISTEMAS.has(secao.key)}
                      onToggleSistema={toggleSistema}
                      onDragStart={onDragStart}
                      onDragEnd={onDragEnd}
                    />
                  ))}
                </div>

                {/* Itens com subgrupo */}
                {Object.entries(subgroups).map(([sg, sgItems]) => (
                  <div key={sg} className="mt-2">
                    <p className="text-2xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider px-1 mb-1">
                      {sg}
                    </p>
                    <div className="flex flex-col gap-1">
                      {sgItems.map((item) => (
                        <ItemCard
                          key={item.key}
                          item={item}
                          fromSection={secao.key}
                          isDragging={dragging?.item.key === item.key}
                          showSistemas={SECOES_COM_SISTEMAS.has(secao.key)}
                          onToggleSistema={toggleSistema}
                          onDragStart={onDragStart}
                          onDragEnd={onDragEnd}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ─── Item draggable ───────────────────────────────────────────────────────────

interface ItemCardProps {
  item: MenuItem;
  fromSection: string;
  isDragging: boolean;
  showSistemas?: boolean;
  onToggleSistema?: (secao: string, itemKey: string, sistema: string) => void;
  onDragStart: (e: React.DragEvent, item: MenuItem, fromSection: string) => void;
  onDragEnd: () => void;
}

const ItemCard: React.FC<ItemCardProps> = ({
  item, fromSection, isDragging, showSistemas, onToggleSistema, onDragStart, onDragEnd,
}) => (
  <div
    draggable
    onDragStart={(e) => onDragStart(e, item, fromSection)}
    onDragEnd={onDragEnd}
    className={`
      flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs
      bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600
      text-gray-700 dark:text-gray-300
      cursor-grab active:cursor-grabbing
      transition-all
      ${isDragging ? "opacity-40 scale-95" : "hover:border-brand-400 hover:shadow-sm"}
    `}
  >
    <GripVertical size={12} className="text-gray-300 dark:text-gray-600 flex-shrink-0" />
    <span className="leading-tight flex-1 select-none">{item.label}</span>

    {/* Checkboxes J / F / A / W — apenas nas seções compartilhadas; W só em Configurações */}
    {showSistemas && (
      <div className="flex items-center gap-2 ml-1 select-none" onClick={(e) => e.stopPropagation()}>
        {SISTEMAS_OPC.filter((s) => s.key !== "whatsapp" || fromSection === "configuracoes").map((s) => {
          const checked = (item.sistemas ?? []).includes(s.key);
          return (
            <label
              key={s.key}
              title={s.key.charAt(0).toUpperCase() + s.key.slice(1)}
              className="flex items-center gap-0.5 cursor-pointer"
              onClick={(e) => { e.stopPropagation(); onToggleSistema?.(fromSection, item.key, s.key); }}
            >
              <input
                type="checkbox"
                readOnly
                checked={checked}
                className={`w-3 h-3 rounded border cursor-pointer ${s.cor}`}
              />
              <span className={`text-2xs font-bold leading-none ${s.cor.split(" ")[0]}`}>{s.sigla}</span>
            </label>
          );
        })}
      </div>
    )}
  </div>
);

export default MenuSistemaPage;
