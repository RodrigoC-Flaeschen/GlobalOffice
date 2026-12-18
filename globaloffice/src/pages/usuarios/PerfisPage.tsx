/*
 * PerfisPage for GlobalOffice
 * Manage access profiles (perfis) with create/edit modal, delete confirmation,
 * and a permissions matrix for configuring per-resource access.
 */

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { Plus, Pencil, Trash2, Loader2, Shield, X, KeyRound, Save, Search } from "lucide-react";
import { profilesService } from "../../services/users.service";
import { UserProfile, Permission } from "../../types/user.types";
import { getErrorMessage } from "../../services/api";
import { inputCls, labelCls, textareaCls, thAcoesCls, tdAcoesCls, iconBtnCls } from '../../styles/form';
import { useToast } from '../../hooks/useToast';
import { usePagination } from '../../hooks/usePagination';
import { Toast } from '../../components/common/Toast';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { Pagination } from '../../components/common/Pagination';
import { useAuthContext } from '../../context/AuthContext';
import { Janela } from "../../components/ui/Janela";
import { EsqueletoTabela } from "../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../components/ui/ErroCarregamento";
import { ListaVazia } from "../../components/ui/ListaVazia";
import { useOrdenacao } from "../../hooks/useOrdenacao";
import { ThOrdenavel } from "../../components/ui/ThOrdenavel";
import { useEstadoNaUrl } from "../../hooks/useEstadoNaUrl";

type ModalMode = null | "create" | "edit" | "permissions";

// System modules/resources for the permissions matrix
const MODULOS_SISTEMA = [
  // ─── Cadastros ──────────────────────────────────────────────────────────────
  { sistema: "cadastros", code: "advogados", label: "Advogados" },
  { sistema: "cadastros", code: "advogado-contrario", label: "Advogado Contrário" },
  { sistema: "cadastros", code: "impostos", label: "Impostos" },
  { sistema: "cadastros", code: "pessoas", label: "Pessoas / Clientes" },
  { sistema: "cadastros", code: "produtos", label: "Produtos" },
  { sistema: "cadastros", code: "servicos", label: "Serviços" },
  { sistema: "cadastros", code: "taxas", label: "Taxas" },
  { sistema: "cadastros", code: "smtp", label: "Config. de SMTP" },
  { sistema: "cadastros", code: "consulta-pessoas", label: "Consulta de Pessoas" },
  { sistema: "cadastros", code: "contas-financeiras", label: "Contas Financeiras" },
  { sistema: "cadastros", code: "empresas", label: "Empresas" },
  { sistema: "cadastros", code: "escritorios", label: "Escritórios" },
  { sistema: "cadastros", code: "estrutura-org", label: "Estrutura Organizacional" },
  { sistema: "cadastros", code: "estrutura-dre", label: "Estrutura DRE" },
  { sistema: "cadastros", code: "formas-pagamento", label: "Formas de Pagamento" },
  { sistema: "cadastros", code: "grupos-economicos", label: "Grupos Econômicos" },
  { sistema: "cadastros", code: "perfis", label: "Perfis de Acesso" },
  { sistema: "cadastros", code: "plano-contas", label: "Plano de Contas" },
  { sistema: "cadastros", code: "tabela-honorarios", label: "Tabela de Honorários" },
  { sistema: "cadastros", code: "usuarios", label: "Usuários" },
  // ─── Jurídico ───────────────────────────────────────────────────────────────
  { sistema: "juridico", code: "acordos-cadastro", label: "Acordos — Cadastro" },
  { sistema: "juridico", code: "acordos-consulta", label: "Acordos — Consulta" },
  { sistema: "juridico", code: "audiencias-consulta", label: "Audiências — Consulta" },
  { sistema: "juridico", code: "audiencias-registro", label: "Audiências — Registro" },
  { sistema: "juridico", code: "prepostos", label: "Audiências — Prepostos" },
  { sistema: "juridico", code: "atualizacao-monetaria", label: "Atualização Monetária" },
  { sistema: "juridico", code: "devedores-cadastro", label: "Cobranças — Cadastro de Devedores" },
  { sistema: "juridico", code: "devedores-consulta", label: "Cobranças — Consulta Devedores" },
  { sistema: "juridico", code: "gerar-peticao", label: "Cobranças — Gerar Petição" },
  { sistema: "juridico", code: "contratos-honor-cadastro", label: "Cont.Honorários — Cadastro" },
  { sistema: "juridico", code: "contratos-honor-consulta", label: "Cont.Honorários — Consulta" },
  { sistema: "juridico", code: "contratos-honor-parcelas", label: "Cont.Honorários — Parcelas" },
  { sistema: "juridico", code: "diarios-config", label: "Diários — Configurações" },
  { sistema: "juridico", code: "diarios-publicacoes", label: "Diários — Consulta Publicações" },
  { sistema: "juridico", code: "diarios-destaques", label: "Diários — Destaques" },
  { sistema: "juridico", code: "diarios-nomes", label: "Diários — Nomes Credenciados" },
  { sistema: "juridico", code: "diarios-gestor", label: "Diários — Gestor de Publicações" },
  { sistema: "juridico", code: "diarios-excecoes-orgaos", label: "Diários — Exceções Órgãos" },
  { sistema: "juridico", code: "diarios-excecoes-varas", label: "Diários — Exceções Varas" },
  { sistema: "juridico", code: "diarios-tarefas", label: "Diários — Tarefas" },
  { sistema: "juridico", code: "foros-cadastro", label: "Foros — Cadastro" },
  { sistema: "juridico", code: "foros-consulta", label: "Foros — Consulta" },
  { sistema: "juridico", code: "jurisprudencias-pesquisa", label: "Jurisprudências — Pesquisa" },
  { sistema: "juridico", code: "jurisprudencias-registro", label: "Jurisprudências — Registro" },
  { sistema: "juridico", code: "anamnese", label: "Anamnese Jurídica" },
  { sistema: "juridico", code: "andamentos", label: "Andamentos" },
  { sistema: "juridico", code: "prazos-cadastro", label: "Prazos — Cadastro" },
  { sistema: "juridico", code: "processos-cadastro", label: "Processos — Cadastro" },
  { sistema: "juridico", code: "prazos-consulta", label: "Prazos — Consulta" },
  { sistema: "juridico", code: "processos-consulta", label: "Processos — Consulta" },
  { sistema: "juridico", code: "graficos", label: "Gráficos Judiciais" },
  { sistema: "juridico", code: "financeiro-juridico", label: "Financeiro Jurídico" },
  { sistema: "juridico", code: "pasta-automatica", label: "Pasta Automática" },
  { sistema: "juridico", code: "pre-participantes", label: "Pré-participantes" },
  { sistema: "juridico", code: "tarefas-processo", label: "Tarefas Vinc. ao Processo" },
  { sistema: "juridico", code: "rpv-precatorios", label: "RPV / Precatórios" },
  // ─── Financeiro ─────────────────────────────────────────────────────────────
  { sistema: "financeiro", code: "boletos-remessa", label: "Boletos — Arquivo de Remessa" },
  { sistema: "financeiro", code: "boletos-retorno", label: "Boletos — Arquivo de Retorno" },
  { sistema: "financeiro", code: "boletos-cadastro", label: "Boletos — Cadastro" },
  { sistema: "financeiro", code: "boletos-consulta", label: "Boletos — Consulta" },
  { sistema: "financeiro", code: "comissoes-consulta", label: "Comissões — Consulta" },
  { sistema: "financeiro", code: "comissoes-controle", label: "Comissões — Controle" },
  { sistema: "financeiro", code: "config-asaas", label: "Config. — ASAAS" },
  { sistema: "financeiro", code: "config-boletos", label: "Config. — Boletos" },
  { sistema: "financeiro", code: "config-comissoes", label: "Config. — Comissões" },
  { sistema: "financeiro", code: "config-nfe", label: "Config. — NFe" },
  { sistema: "financeiro", code: "config-nfse", label: "Config. — NFSe" },
  { sistema: "financeiro", code: "config-cobranca", label: "Config. — Gestão de Cobrança" },
  { sistema: "financeiro", code: "empresa-ativa", label: "Config. — Empresa Ativa" },
  { sistema: "financeiro", code: "modelos-notas", label: "Config. — Modelos de Notas" },
  { sistema: "financeiro", code: "padrao-receitas", label: "Config. — Padrão para Receitas" },
  { sistema: "financeiro", code: "conciliacao", label: "Contas — Conciliação Bancária" },
  { sistema: "financeiro", code: "contas-movimentacao", label: "Contas — Movimentação" },
  { sistema: "financeiro", code: "contratos-cadastro", label: "Contratos — Cadastro" },
  { sistema: "financeiro", code: "contratos-consulta", label: "Contratos — Consulta" },
  { sistema: "financeiro", code: "titulos-cobranca", label: "Contratos — Títulos de Cobrança" },
  { sistema: "financeiro", code: "dre", label: "Consulta DRE" },
  { sistema: "financeiro", code: "fluxo-caixa", label: "Consulta Fluxo de Caixa" },
  { sistema: "financeiro", code: "propostas", label: "Controle de Propostas" },
  { sistema: "financeiro", code: "despesas-consulta", label: "Despesas — Consulta" },
  { sistema: "financeiro", code: "despesas-estornos", label: "Despesas — Estornos" },
  { sistema: "financeiro", code: "despesas-lancamento", label: "Despesas — Lançamento" },
  { sistema: "financeiro", code: "despesas-quitacao", label: "Despesas — Quitação" },
  { sistema: "financeiro", code: "estoque-consulta", label: "Estoque — Consulta" },
  { sistema: "financeiro", code: "estoque-movimentacao", label: "Estoque — Movimentação" },
  { sistema: "financeiro", code: "cobranca-unidades", label: "Gestão Cobrança — Unidades" },
  { sistema: "financeiro", code: "cobranca-importacao", label: "Gestão Cobrança — Importação Excel" },
  { sistema: "financeiro", code: "cobranca-registros", label: "Gestão Cobrança — Registros" },
  { sistema: "financeiro", code: "cobranca-relatorios", label: "Gestão Cobrança — Relatórios" },
  { sistema: "financeiro", code: "cobranca-textos", label: "Gestão Cobrança — Textos Notificação" },
  { sistema: "financeiro", code: "nfse-xml-contador", label: "NFSe — Enviar XML Contador" },
  { sistema: "financeiro", code: "nfse-importacao", label: "NFSe — Importação XML" },
  { sistema: "financeiro", code: "nfse-status", label: "NFSe — Status do Serviço" },
  { sistema: "financeiro", code: "rascunho-consulta", label: "Rascunho — Consulta" },
  { sistema: "financeiro", code: "rascunho-lancamento", label: "Rascunho — Lançamento" },
  { sistema: "financeiro", code: "receitas-consulta", label: "Receitas — Consulta" },
  { sistema: "financeiro", code: "receitas-estornos", label: "Receitas — Estornos" },
  { sistema: "financeiro", code: "receitas-lancamento", label: "Receitas — Lançamento" },
  { sistema: "financeiro", code: "receitas-quitacao", label: "Receitas — Quitação" },
  // ─── Administrativo ─────────────────────────────────────────────────────────
  { sistema: "administrativo", code: "agenda-atendimento", label: "Agenda do Atendimento" },
  { sistema: "administrativo", code: "agenda-geral", label: "Agenda Geral" },
  { sistema: "administrativo", code: "calendario", label: "Calendário" },
  { sistema: "administrativo", code: "consulta-calendario", label: "Consulta Calendário Geral" },
  { sistema: "administrativo", code: "registro-eventos", label: "Registro de Eventos" },
  { sistema: "administrativo", code: "consulta-atendimento", label: "Atendimento — Consulta" },
  { sistema: "administrativo", code: "registro-atendimento", label: "Atendimento — Registro" },
  { sistema: "administrativo", code: "banco-horas-consulta", label: "Banco de Horas — Consulta" },
  { sistema: "administrativo", code: "cronometros", label: "Banco de Horas — Cronômetros" },
  { sistema: "administrativo", code: "lancamento-atividades", label: "Banco de Horas — Lançamento" },
  { sistema: "administrativo", code: "ponto-ajustes", label: "Ponto — Ajustes/Abonos" },
  { sistema: "administrativo", code: "ponto-config", label: "Ponto — Configurações" },
  { sistema: "administrativo", code: "ponto-consulta", label: "Ponto — Consulta" },
  { sistema: "administrativo", code: "crm-leads", label: "CRM — Leads e funil" },
  { sistema: "administrativo", code: "crm-redes", label: "CRM — Redes sociais" },
  { sistema: "administrativo", code: "painel-gestor", label: "Painel do gestor" },
  { sistema: "administrativo", code: "crm-mensagens", label: "CRM — Mensagens padrão" },
  { sistema: "administrativo", code: "tarefas-consulta", label: "Tarefas — Consulta" },
  { sistema: "administrativo", code: "controle-acesso", label: "Controle de Acesso" },
  { sistema: "administrativo", code: "zoom-config", label: "Configurar ZOOM" },
  { sistema: "administrativo", code: "fluxo-tarefas", label: "Fluxo de Tarefas" },
  { sistema: "administrativo", code: "grade-horarios", label: "Grade de Horários" },
  { sistema: "administrativo", code: "quadro-atividades", label: "Quadro de Atividades" },
  { sistema: "administrativo", code: "kanban", label: "Quadro Kanban" },
  { sistema: "administrativo", code: "registro-tarefas", label: "Registro de Tarefas" },
  { sistema: "administrativo", code: "docs-digitalizados", label: "Documentos Digitalizados" },
  { sistema: "administrativo", code: "docs-registrados", label: "Documentos Registrados" },
  { sistema: "administrativo", code: "editor-docs", label: "Editor de Documentos" },
  { sistema: "administrativo", code: "geracao-impressao", label: "Geração para Impressão" },
  // ─── Tabelas ────────────────────────────────────────────────────────────────
  { sistema: "tabelas", code: "areas", label: "Áreas" },
  { sistema: "tabelas", code: "assuntos-atendimento", label: "Assuntos do Atendimento" },
  { sistema: "tabelas", code: "assuntos-tarefas", label: "Assuntos de Tarefas" },
  { sistema: "tabelas", code: "autenticacao-2fa", label: "Autenticação 2 Fatores" },
  { sistema: "tabelas", code: "centros-custos", label: "Centros de Custos" },
  { sistema: "tabelas", code: "cfop", label: "CFOP" },
  { sistema: "tabelas", code: "classe-processos", label: "Classe de Processos" },
  { sistema: "tabelas", code: "class-advogados", label: "Classif. de Advogados" },
  { sistema: "tabelas", code: "class-clientes", label: "Classif. de Clientes" },
  { sistema: "tabelas", code: "class-processos", label: "Classif. de Processos" },
  { sistema: "tabelas", code: "class-tarefas", label: "Classif. de Tarefas" },
  { sistema: "tabelas", code: "class-financeiras", label: "Classif. Financeiras" },
  { sistema: "tabelas", code: "compromissos-prazos", label: "Compromissos de Prazos" },
  { sistema: "tabelas", code: "csosn", label: "CSOSN" },
  { sistema: "tabelas", code: "cst-cofins", label: "CST COFINS" },
  { sistema: "tabelas", code: "cst-icms", label: "CST ICMS" },
  { sistema: "tabelas", code: "cst-ipi", label: "CST IPI" },
  { sistema: "tabelas", code: "cst-pis", label: "CST PIS" },
  { sistema: "tabelas", code: "especialidades-adv", label: "Especialidades de Advogados" },
  { sistema: "tabelas", code: "fases-acordo", label: "Fases do Acordo" },
  { sistema: "tabelas", code: "fases-processo", label: "Fases de Processo" },
  { sistema: "tabelas", code: "grupos-clientes", label: "Grupos de Clientes" },
  { sistema: "tabelas", code: "historico-padrao", label: "Histórico Padrão" },
  { sistema: "tabelas", code: "instrucoes-padronizadas", label: "Instruções Padronizadas" },
  { sistema: "tabelas", code: "itens-cobranca", label: "Itens para Cobrança" },
  { sistema: "tabelas", code: "just-cancelamento", label: "Justif. de Cancelamento" },
  { sistema: "tabelas", code: "just-inutilizacao", label: "Justif. de Inutilização" },
  { sistema: "tabelas", code: "materias", label: "Matérias" },
  { sistema: "tabelas", code: "natureza-operacao", label: "Natureza da Operação" },
  { sistema: "tabelas", code: "objeto-acao", label: "Objeto da Ação" },
  { sistema: "tabelas", code: "obs-padronizada", label: "Observação Padronizada" },
  { sistema: "tabelas", code: "opcoes-pagamento", label: "Opções de Pagamento" },
  { sistema: "tabelas", code: "orgao-julgador", label: "Órgão Julgador" },
  { sistema: "tabelas", code: "origem-mercadorias", label: "Origem de Mercadorias" },
  { sistema: "tabelas", code: "profissoes", label: "Profissões" },
  { sistema: "tabelas", code: "qualificacoes", label: "Qualificações" },
  { sistema: "tabelas", code: "ramos-atividade", label: "Ramos da Atividade" },
  { sistema: "tabelas", code: "ramos-direito", label: "Ramos do Direito" },
  { sistema: "tabelas", code: "relatores", label: "Relatores" },
  { sistema: "tabelas", code: "situacoes-acordo", label: "Situações do Acordo" },
  { sistema: "tabelas", code: "situacoes-processo", label: "Situações do Processo" },
  { sistema: "tabelas", code: "tab-honorarios", label: "Tabela para Honorários" },
  { sistema: "tabelas", code: "tarefas-financeiras", label: "Tarefas Financeiras" },
  { sistema: "tabelas", code: "tipos-acao", label: "Tipos de Ação" },
  { sistema: "tabelas", code: "tipos-abono", label: "Tipos de Abono" },
  { sistema: "tabelas", code: "tipos-atendimento", label: "Tipos de Atendimento" },
  { sistema: "tabelas", code: "tipos-audiencia", label: "Tipos de Audiência" },
  { sistema: "tabelas", code: "tipos-cobranca", label: "Tipos de Cobrança" },
  { sistema: "tabelas", code: "tipos-compromisso", label: "Tipos de Compromisso" },
  { sistema: "tabelas", code: "tipos-contato", label: "Tipos de Contato" },
  { sistema: "tabelas", code: "tipos-contrato", label: "Tipos de Contrato" },
  { sistema: "tabelas", code: "tipos-documento", label: "Tipos de Documento" },
  { sistema: "tabelas", code: "tipos-execucao", label: "Tipos de Execução" },
  { sistema: "tabelas", code: "tipos-movimento", label: "Tipos de Movimento" },
  { sistema: "tabelas", code: "tipos-tarefa", label: "Tipos de Tarefa" },
  { sistema: "tabelas", code: "tipos-sentenca", label: "Tipos de Sentença" },
  { sistema: "tabelas", code: "tratamentos", label: "Tratamentos" },
  // ─── WhatsApp ───────────────────────────────────────────────────────────────
  { sistema: "whatsapp", code: "whatsapp-config", label: "Configurar WhatsApp" },
  { sistema: "whatsapp", code: "whatsapp-historico", label: "Histórico de Mensagens" },
  // ─── Inteligência Artificial ─────────────────────────────────────────────────
  { sistema: "ia", code: "ia-chatgpt", label: "Configurar ChatGPT" },
  { sistema: "ia", code: "ia-gemini", label: "Configurar Google Gemini" },
  { sistema: "ia", code: "ia-claude", label: "Configurar Claude IA" },
];

// Módulos do menu Master (Qualidata) — espelha MASTER_MENU do backend
const MODULOS_MASTER = [
  // ─── Cadastros ──────────────────────────────────────────────────────────────
  { sistema: "master-cadastros", code: "master-pessoas", label: "Cadastro de Pessoas" },
  { sistema: "master-cadastros", code: "master-smtp", label: "Configuração de SMTP" },
  { sistema: "master-cadastros", code: "master-consulta-pessoas", label: "Consulta Cadastro Pessoas" },
  { sistema: "master-cadastros", code: "master-empresas", label: "Empresas" },
  { sistema: "master-cadastros", code: "master-escritorios", label: "Escritórios" },
  { sistema: "master-cadastros", code: "master-estrutura-org", label: "Estrutura Organizacional" },
  { sistema: "master-cadastros", code: "master-perfis", label: "Perfis de Usuários" },
  { sistema: "master-cadastros", code: "master-usuarios", label: "Usuários" },
  // ─── WhatsApp ───────────────────────────────────────────────────────────────
  { sistema: "master-whatsapp", code: "master-whatsapp-chatbot", label: "Configurar Chatbot" },
  { sistema: "master-whatsapp", code: "master-whatsapp-config", label: "Configurar WhatsApp" },
  { sistema: "master-whatsapp", code: "master-whatsapp-historico", label: "Histórico de Mensagens" },
  // ─── Inteligência Artificial ─────────────────────────────────────────────────
  { sistema: "master-ia", code: "master-ia-chatgpt", label: "Configurar ChatGPT" },
  { sistema: "master-ia", code: "master-ia-gemini", label: "Configurar Google Gemini" },
  { sistema: "master-ia", code: "master-ia-claude", label: "Configurar Claude IA" },
  // ─── Tabelas ────────────────────────────────────────────────────────────────
  { sistema: "master-tabelas", code: "master-autenticacao-2fa", label: "Autenticação em 2 Fatores" },
  { sistema: "master-tabelas", code: "master-class-clientes", label: "Classificações de Clientes" },
  { sistema: "master-tabelas", code: "master-conexoes-ativas", label: "Conexões Ativas" },
  { sistema: "master-tabelas", code: "master-grupos-clientes", label: "Grupos de Clientes" },
  { sistema: "master-tabelas", code: "master-indices-correcao", label: "Índices de Correção" },
  { sistema: "master-tabelas", code: "master-materias", label: "Matérias" },
  { sistema: "master-tabelas", code: "master-profissoes", label: "Profissões" },
  { sistema: "master-tabelas", code: "master-ramos-atividade", label: "Ramos da Atividade" },
  { sistema: "master-tabelas", code: "master-tabelas-correcao", label: "Tabelas de Correção" },
  { sistema: "master-tabelas", code: "master-tipos-contato", label: "Tipos de Contato" },
  { sistema: "master-tabelas", code: "master-tipos-documento", label: "Tipos de Documento" },
  { sistema: "master-tabelas", code: "master-tratamentos", label: "Tratamentos" },
];

// Mapeamento label ↔ campo para as colunas de permissão
const COLUNAS_PERM = [
  { label: "Visualizar", field: "canView"   as const },
  { label: "Incluir",    field: "canCreate" as const },
  { label: "Editar",     field: "canEdit"   as const },
  { label: "Excluir",    field: "canDelete" as const },
];

const SISTEMA_LABEL: Record<string, string> = {
  // Clientes
  cadastros: "Cadastros",
  juridico: "Jurídico",
  financeiro: "Financeiro",
  administrativo: "Administrativo",
  tabelas: "Tabelas",
  whatsapp: "WhatsApp",
  ia: "Inteligência Artificial",
  // Master (Qualidata)
  "master-cadastros": "Cadastros",
  "master-whatsapp": "WhatsApp",
  "master-ia": "Inteligência Artificial",
  "master-tabelas": "Tabelas",
};

// ---- Permission Matrix Modal ----
interface PermissionsModalProps {
  profile: UserProfile;
  onClose: () => void;
}

const PermissionsModal: React.FC<PermissionsModalProps> = ({ profile, onClose }) => {
  type PermMatrix = Record<
    string,
    { canView: boolean; canCreate: boolean; canEdit: boolean; canDelete: boolean }
  >;

  const { user } = useAuthContext();

  // Master (Qualidata) vê somente as telas do menu master; clientes veem módulos contratados + cadastros (módulo base sempre disponível)
  const modulosVisiveis = useMemo(
    () =>
      user?.isMasterTenant
        ? MODULOS_MASTER
        : MODULOS_SISTEMA.filter(
            (m) => m.sistema === "cadastros" || m.sistema === "tabelas" || (user?.modules ?? []).includes(m.sistema),
          ),
    [user],
  );

  const [matrix, setMatrix] = useState<PermMatrix>({});
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [buscaMod, setBuscaMod] = useState("");
  const [filtroSistema, setFiltroSistema] = useState("");

  useEffect(() => {
    profilesService
      .getOne(profile.id)
      .then((data) => {
        const initial: PermMatrix = {};
        // Inicializa apenas os módulos visíveis para este contexto (master ou cliente)
        for (const mod of modulosVisiveis) {
          initial[mod.code] = { canView: false, canCreate: false, canEdit: false, canDelete: false };
        }
        // Sobrepõe com as permissões já salvas no banco
        if (data.permissions) {
          for (const p of data.permissions) {
            if (initial[p.moduleCode] !== undefined) {
              initial[p.moduleCode] = {
                canView: p.canView,
                canCreate: p.canCreate,
                canEdit: p.canEdit,
                canDelete: p.canDelete,
              };
            }
          }
        }
        setMatrix(initial);
      })
      .catch((err) => {
        setError(getErrorMessage(err) || "Erro ao carregar permissões.");
      })
      .finally(() => setIsLoading(false));
  }, [profile.id, modulosVisiveis]);

  const toggle = (code: string, field: keyof PermMatrix[string]) => {
    setMatrix((prev) => ({
      ...prev,
      [code]: { ...prev[code], [field]: !prev[code][field] },
    }));
  };

  const allMarked =
    Object.values(matrix).length > 0 &&
    Object.values(matrix).every((p) => p.canView && p.canCreate && p.canEdit && p.canDelete);

  const markAll = (value: boolean) => {
    setMatrix((prev) => {
      const next = { ...prev };
      for (const code of Object.keys(next)) {
        next[code] = { canView: value, canCreate: value, canEdit: value, canDelete: value };
      }
      return next;
    });
  };

  const toggleColumn = (field: keyof PermMatrix[string]) => {
    const allInCol = Object.values(matrix).every((p) => p[field]);
    setMatrix((prev) => {
      const next = { ...prev };
      for (const code of Object.keys(next)) {
        next[code] = { ...next[code], [field]: !allInCol };
      }
      return next;
    });
  };

  const handleSave = async () => {
    setIsSaving(true);
    setError("");
    try {
      const permissions: Permission[] = Object.entries(matrix).map(([moduleCode, perms]) => ({
        moduleCode,
        canView: perms.canView,
        canCreate: perms.canCreate,
        canEdit: perms.canEdit,
        canDelete: perms.canDelete,
      }));
      await profilesService.updatePermissions(profile.id, permissions);
      onClose();
    } catch (err) {
      setError(getErrorMessage(err) || "Erro ao salvar permissões.");
    } finally {
      setIsSaving(false);
    }
  };

  // Agrupa todos os módulos visíveis para este cliente
  const grouped = useMemo(
    () =>
      modulosVisiveis.reduce<Record<string, typeof MODULOS_SISTEMA>>((acc, mod) => {
        if (!acc[mod.sistema]) acc[mod.sistema] = [];
        acc[mod.sistema].push(mod);
        return acc;
      }, {}),
    [modulosVisiveis],
  );

  // Sistemas disponíveis (para os pills de filtro)
  const sistemasDisponiveis = Object.keys(grouped);

  // Grupos filtrados por sistema e busca
  const groupedFiltrado = useMemo(() => {
    const result: Record<string, typeof MODULOS_SISTEMA> = {};
    for (const [sistema, mods] of Object.entries(grouped)) {
      if (filtroSistema && sistema !== filtroSistema) continue;
      const filtrados = buscaMod.trim()
        ? mods.filter((m) => m.label.toLowerCase().includes(buscaMod.toLowerCase()))
        : mods;
      if (filtrados.length > 0) result[sistema] = filtrados;
    }
    return result;
  }, [grouped, filtroSistema, buscaMod]);

  return (
    <Janela aoFechar={onClose} className="fixed inset-0 bg-black/50 z-janela flex items-center justify-center p-4">
      <div className="bg-white dark:bg-gray-800 rounded-2xl w-full max-w-3xl shadow-xl flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-100 dark:border-gray-700 flex-shrink-0">
          <div>
            <h2 className="text-lg font-semibold text-gray-800 dark:text-white">
              Permissões — {profile.nome}
            </h2>
            <p className="text-xs text-gray-400 mt-0.5">
              Configure o acesso por recurso do sistema
            </p>
          </div>
          <button aria-label="Fechar"
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
          >
            <X size={20} />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto flex-1 p-6">
          {error && (
            <div className="mb-4 bg-red-50 dark:bg-red-900/20 text-red-600 text-sm rounded-lg p-3">
              {error}
            </div>
          )}
          {isLoading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="animate-spin text-gray-400" size={24} />
            </div>
          ) : (
            <>
              {/* Barra de seleção rápida */}
              <div className="flex flex-wrap items-center justify-end gap-3 mb-5 px-3 py-2.5 bg-gray-50 dark:bg-gray-700/50 rounded-xl border border-gray-100 dark:border-gray-600">
                <button
                  type="button"
                  onClick={() => markAll(!allMarked)}
                  className="px-3 py-1.5 text-xs font-semibold bg-brand-600 hover:bg-brand-700 text-white rounded-lg transition"
                >
                  {allMarked ? "Desmarcar Todos" : "Marcar Todos"}
                </button>
                <div className="w-px h-4 bg-gray-300 dark:bg-gray-600 mx-1" />
                <span className="text-xs text-gray-400 dark:text-gray-500">Coluna inteira:</span>
                {COLUNAS_PERM.map((col) => {
                  const allInCol =
                    Object.values(matrix).length > 0 &&
                    Object.values(matrix).every((p) => p[col.field]);
                  return (
                    <label
                      key={col.field}
                      className="flex items-center gap-1.5 cursor-pointer text-xs font-medium text-gray-600 dark:text-gray-300 select-none"
                    >
                      <input
                        type="checkbox"
                        checked={allInCol}
                        onChange={() => toggleColumn(col.field)}
                        className="w-3.5 h-3.5 accent-brand-600 cursor-pointer"
                      />
                      {col.label}
                    </label>
                  );
                })}
              </div>

            {/* Busca + filtro por sistema */}
            <div className="flex flex-wrap gap-2 mb-4">
              <div className="relative flex-1 min-w-[180px]">
                <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Buscar módulo..."
                  value={buscaMod}
                  onChange={(e) => setBuscaMod(e.target.value)}
                  className="w-full pl-8 pr-7 py-1.5 text-xs border border-gray-200 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-1 focus:ring-brand-500"
                />
                {buscaMod && (
                  <button aria-label="Limpar" onClick={() => setBuscaMod("")} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                    <X size={12} />
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5 items-center">
                <button
                  onClick={() => setFiltroSistema("")}
                  className={`px-2.5 py-1 text-xs rounded-lg font-medium transition ${!filtroSistema ? "bg-brand-600 text-white" : "bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600"}`}
                >
                  Todos
                </button>
                {sistemasDisponiveis.map((s) => (
                  <button
                    key={s}
                    onClick={() => setFiltroSistema(s === filtroSistema ? "" : s)}
                    className={`px-2.5 py-1 text-xs rounded-lg font-medium transition ${filtroSistema === s ? "bg-brand-600 text-white" : "bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600"}`}
                  >
                    {SISTEMA_LABEL[s] || s}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-6">
              {Object.entries(groupedFiltrado).length === 0 ? (
                <p className="text-sm text-gray-400 text-center py-6">Nenhum módulo encontrado.</p>
              ) : Object.entries(groupedFiltrado).map(([sistema, mods]) => (
                <div key={sistema}>
                  <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
                    {SISTEMA_LABEL[sistema] || sistema}
                  </p>
                  <div className="bg-gray-50 dark:bg-gray-700/50 rounded-xl overflow-hidden">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-gray-100 dark:border-gray-600">
                          <th className="text-left px-4 py-2 text-xs font-medium text-gray-500 dark:text-gray-400 w-full">
                            Recurso
                          </th>
                          {["Visualizar", "Incluir", "Editar", "Excluir"].map((col) => (
                            <th
                              key={col}
                              className="px-3 py-2 text-xs font-medium text-gray-500 dark:text-gray-400 text-center whitespace-nowrap"
                            >
                              {col}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {mods.map((mod) => {
                          const p = matrix[mod.code] || {
                            canView: false,
                            canCreate: false,
                            canEdit: false,
                            canDelete: false,
                          };
                          return (
                            <tr
                              key={mod.code}
                              className="border-b border-gray-100 dark:border-gray-600 last:border-0 hover:bg-gray-100 dark:hover:bg-gray-600/30 transition"
                            >
                              <td className="px-4 py-2.5 text-gray-700 dark:text-gray-300">
                                {mod.label}
                              </td>
                              {(
                                [
                                  ["canView", "bg-blue-500"],
                                  ["canCreate", "bg-green-500"],
                                  ["canEdit", "bg-yellow-500"],
                                  ["canDelete", "bg-red-500"],
                                ] as const
                              ).map(([field, _color]) => (
                                <td key={field} className="px-3 py-2.5 text-center">
                                  <input
                                    type="checkbox"
                                    checked={p[field]}
                                    onChange={() =>
                                      toggle(mod.code, field as keyof PermMatrix[string])
                                    }
                                    className={`w-4 h-4 rounded border-gray-300 focus:ring-2 accent-brand-600 cursor-pointer`}
                                    title={`${field} — ${mod.label}`}
                                  />
                                </td>
                              ))}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex gap-3 p-6 border-t border-gray-100 dark:border-gray-700 flex-shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2 border border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700 transition text-sm font-medium"
          >
            Cancelar
          </button>
          <button
            onClick={handleSave}
            disabled={isSaving || isLoading}
            className="flex-1 py-2 bg-brand-600 hover:bg-brand-700 disabled:bg-brand-400 text-white rounded-xl transition text-sm font-medium flex items-center justify-center gap-2"
          >
            {isSaving && <Loader2 size={16} className="animate-spin" />}
            <Save size={16} />
            Gravar Permissões
          </button>
        </div>
      </div>
    </Janela>
  );
};

// ---- Profile Form ----
interface ProfileFormProps {
  initial?: UserProfile | null;
  onSubmit: (dto: { nome: string; descricao?: string }) => Promise<void>;
  onCancel: () => void;
  isLoading: boolean;
  error: string;
}

const ProfileForm: React.FC<ProfileFormProps> = ({
  initial,
  onSubmit,
  onCancel,
  isLoading,
  error,
}) => {
  const [nome, setNome] = useState(initial?.nome || "");
  const [descricao, setDescricao] = useState(initial?.descricao || "");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({ nome, descricao: descricao || undefined });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div className="bg-red-50 dark:bg-red-900/20 text-red-600 text-sm rounded-lg p-3">
          {error}
        </div>
      )}
      <div>
        <label htmlFor="perfis-nome" className={labelCls}>Nome *</label>
        <input id="perfis-nome"
          required
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          placeholder="Ex: Advogado, Estagiário, Financeiro..."
          className={inputCls}
        />
      </div>
      <div>
        <label htmlFor="perfis-descricao" className={labelCls}>Descrição</label>
        <textarea id="perfis-descricao"
          value={descricao}
          onChange={(e) => setDescricao(e.target.value)}
          rows={3}
          placeholder="Descreva as responsabilidades deste perfil..."
          className={textareaCls}
        />
      </div>
      <div className="flex gap-3 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 py-2 border border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700 transition text-sm font-medium"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={isLoading}
          className="flex-1 py-2 bg-brand-600 hover:bg-brand-700 disabled:bg-brand-400 text-white rounded-xl transition text-sm font-medium flex items-center justify-center gap-2"
        >
          {isLoading && <Loader2 size={16} className="animate-spin" />}
          Gravar
        </button>
      </div>
    </form>
  );
};

// ---- Main Page ----
export const PerfisPage: React.FC = () => {
  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [modalMode, setModalMode] = useState<ModalMode>(null);
  const [selectedProfile, setSelectedProfile] = useState<UserProfile | null>(null);
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState("");
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");
  const { toast, showToast } = useToast();
  const [confirmDialog, setConfirmDialog] = useState<{ open: boolean; label: string; onConfirm: () => void | Promise<unknown> }>({
    open: false, label: "", onConfirm: () => {},
  });

  const perfisFiltrados = useMemo(() => {
    if (!busca.trim()) return profiles;
    const q = busca.toLowerCase();
    return profiles.filter(p =>
      [p.nome, p.descricao].some(v => String(v ?? '').toLowerCase().includes(q))
    );
  }, [profiles, busca]);

  const ordem = useOrdenacao(perfisFiltrados);
  const { page, setPage, totalPages, paginatedItems, total, pageSize } = usePagination(ordem.itens, undefined, { naUrl: true });

  const loadProfiles = useCallback(async () => {
    setIsLoading(true);
    setLoadError("");
    try {
      const data = await profilesService.list();
      setProfiles(data);
    } catch (err) {
      setLoadError(getErrorMessage(err) || "Erro ao carregar dados. Tente novamente.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfiles();
  }, [loadProfiles]);

  const handleCreate = async (dto: { nome: string; descricao?: string }) => {
    setFormLoading(true);
    setFormError("");
    try {
      await profilesService.create(dto);
      setModalMode(null);
      loadProfiles();
      showToast('success', 'Perfil cadastrado com sucesso!');
    } catch (err) {
      setFormError(getErrorMessage(err));
    } finally {
      setFormLoading(false);
    }
  };

  const handleUpdate = async (dto: { nome: string; descricao?: string }) => {
    if (!selectedProfile) return;
    setFormLoading(true);
    setFormError("");
    try {
      await profilesService.update(selectedProfile.id, dto);
      setModalMode(null);
      setSelectedProfile(null);
      loadProfiles();
      showToast('success', 'Perfil alterado com sucesso!');
    } catch (err) {
      setFormError(getErrorMessage(err));
    } finally {
      setFormLoading(false);
    }
  };

  const handleDelete = (profile: UserProfile) => {
    setConfirmDialog({
      open: true,
      label: profile.nome,
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await profilesService.remove(profile.id);
            loadProfiles();
            showToast('success', `"${profile.nome}" excluído com sucesso!`);
          } catch (err) {
            showToast('error', getErrorMessage(err) || 'Erro ao excluir. Tente novamente.');
          }
        } finally {
          setConfirmDialog((prev) => ({ ...prev, open: false }));
        }
      },
    });
  };

  const closeModal = () => {
    setModalMode(null);
    setSelectedProfile(null);
    setFormError("");
  };

  return (
    <div>
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <ConfirmDialog
        open={confirmDialog.open}
        message={`Tem certeza que deseja excluir "${confirmDialog.label}"? Esta ação não pode ser desfeita.`}
        onConfirm={confirmDialog.onConfirm}
        onCancel={() => setConfirmDialog((prev) => ({ ...prev, open: false }))}
      />
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">
            Perfis de Acesso
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {profiles.length} perfis cadastrados
          </p>
        </div>
        <button
          onClick={() => {
            setSelectedProfile(null);
            setFormError("");
            setModalMode("create");
          }}
          className="flex items-center gap-2 px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white rounded-xl transition text-sm font-medium"
        >
          <Plus size={16} />
          Novo
        </button>
      </div>

      {/* Busca rápida */}
      <div className="mb-4 relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input
          type="text"
          placeholder="Pesquisar por nome ou descrição..."
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          className="w-full pl-9 pr-8 py-2.5 text-sm border border-gray-200 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-brand-500"
        />
        {busca && (
          <button aria-label="Limpar" onClick={() => setBusca("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
            <X size={13} />
          </button>
        )}
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
        {isLoading ? (
          <EsqueletoTabela colunas={3} />
        ) : loadError ? (
          <ErroCarregamento aoTentarDeNovo={() => loadProfiles()} />
        ) : profiles.length === 0 ? (
          <ListaVazia icone={<Shield size={36} strokeWidth={1.5} />} titulo="Nenhum perfil cadastrado" acao={{ rotulo: "Cadastrar perfil", aoClicar: () => { setSelectedProfile(null); setFormError(""); setModalMode("create"); } }} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  <ThOrdenavel ordem={ordem} campo="nome" className="text-left px-3 py-4 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Nome</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="descricao" className="text-left px-3 py-4 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Descrição</ThOrdenavel>
                  <th className={thAcoesCls}>
                    Ações
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {paginatedItems.map((p) => (
                  <tr
                    key={p.id}
                    className="hover:bg-gray-50 dark:hover:bg-gray-700/50 transition"
                  >
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-brand-100 dark:bg-brand-900/20 rounded-lg flex items-center justify-center">
                          <Shield size={16} className="text-brand-600" />
                        </div>
                        <span className="text-sm font-medium text-gray-800 dark:text-white">
                          {p.nome}
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-sm text-gray-500 dark:text-gray-400">
                      {p.descricao || "—"}
                    </td>
                    <td className={tdAcoesCls}>
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => {
                            setSelectedProfile(p);
                            setModalMode("permissions");
                          }}
                          className={iconBtnCls}
                          title="Permissões"
                        >
                          <KeyRound size={15} />
                        </button>
                        <button
                          onClick={() => {
                            setSelectedProfile(p);
                            setFormError("");
                            setModalMode("edit");
                          }}
                          className={iconBtnCls}
                          title="Editar"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          onClick={() => handleDelete(p)}
                          className={iconBtnCls}
                          title="Excluir"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination page={page} totalPages={totalPages} total={total} pageSize={pageSize} onPageChange={setPage} />
          </div>
        )}
      </div>

      {/* Create/Edit Modal */}
      {(modalMode === "create" || modalMode === "edit") && (
        <Janela aoFechar={closeModal} className="fixed inset-0 bg-black/50 z-janela flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl w-full max-w-md shadow-xl">
            <div className="flex items-center justify-between p-6 border-b border-gray-100 dark:border-gray-700">
              <h2 className="text-lg font-semibold text-gray-800 dark:text-white">
                {modalMode === "create"
                  ? "Novo Perfil"
                  : `Editar: ${selectedProfile?.nome}`}
              </h2>
              <button aria-label="Fechar"
                onClick={closeModal}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
              >
                <X size={20} />
              </button>
            </div>
            <div className="p-6">
              <ProfileForm
                initial={selectedProfile}
                onSubmit={modalMode === "create" ? handleCreate : handleUpdate}
                onCancel={closeModal}
                isLoading={formLoading}
                error={formError}
              />
            </div>
          </div>
        </Janela>
      )}

      {/* Permissions Matrix Modal */}
      {modalMode === "permissions" && selectedProfile && (
        <PermissionsModal profile={selectedProfile} onClose={closeModal} />
      )}
    </div>
  );
};

export default PerfisPage;
