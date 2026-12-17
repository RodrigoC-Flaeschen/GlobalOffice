/*
 * CadastroPessoasPage — cadastro completo de pessoas (PF e PJ)
 * Rota: /cadastros/pessoas
 */

import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useLocation, useNavigate } from "react-router";
import { inputCls, selectCls, labelCls, textareaCls, thIdCls, tdIdCls, thAcoesCls, tdAcoesCls, iconBtnCls } from '../../../styles/form';
import { ConfirmDialog } from '../../../components/common/ConfirmDialog';
import { useConfirmDialog } from '../../../hooks/useConfirmDialog';
import {
  Plus, Pencil, Trash2, Loader2, Users, X,
  FileText, Phone, BarChart2, Mail, Database,
  Settings, ClipboardList, Search, CheckCircle, AlertCircle, RefreshCw,
  Download, Save, Printer, Eye, Eraser, Scale,
} from "lucide-react";
import { api } from '../../../services/api';
import { useAuth } from '../../../hooks/useAuth';
import { IdBadge } from '../../../components/common/IdBadge';
import { DateInput } from '../../../components/ui/DateInput';
import { FileDropZone } from '../../../components/ui/FileDropZone';
import { htmlSeguro } from "../../../utils/htmlSeguro";
import { verificarDocumentoRepetido } from "../../../utils/documentoPessoa";
import { Janela } from "../../../components/ui/Janela";
import { cor } from "../../../styles/cores";
import { EsqueletoFormulario, EsqueletoTabela } from "../../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../../components/ui/ErroCarregamento";
import { ListaVazia } from "../../../components/ui/ListaVazia";
import { useErrosCampos, campoComErroCls } from "../../../hooks/useErrosCampos";
import { MensagemCampo } from "../../../components/ui/MensagemCampo";
import { cn } from "../../../utils";
import { emailValido } from "../../../utils/formatar";
import { useOrdenacao } from "../../../hooks/useOrdenacao";
import { ThOrdenavel } from "../../../components/ui/ThOrdenavel";
import { usePermission } from "../../../hooks/usePermission";
import { ComCadastroRapido } from "../../../components/common/CadastroRapidoTabela";
import { comItemNovo } from "../../../components/common/cadastroRapido";

interface Pessoa {
  id: number | string;
  nome: string;
  cpfCnpj?: string;
  cidade?: string;
  uf?: string;
  telefone?: string;
  celular?: string;
  email?: string;
  retencaoIss?: boolean;
  ativo?: boolean;
  tipoCliente?: boolean;
  tipoFornecedor?: boolean;
  tipoVendedor?: boolean;
  tipoAuxiliar?: boolean;
  tipoFuncionario?: boolean;
  tipoParteAdversa?: boolean;
}

const TIPO_BADGES = [
  { key: 'tipoCliente' as const, label: 'C', title: 'Cliente', color: 'bg-blue-100 text-blue-700' },
  { key: 'tipoFornecedor' as const, label: 'F', title: 'Fornecedor', color: 'bg-green-100 text-green-700' },
  { key: 'tipoVendedor' as const, label: 'V', title: 'Vendedor', color: 'bg-purple-100 text-purple-700' },
  { key: 'tipoAuxiliar' as const, label: 'A', title: 'Auxiliar', color: 'bg-yellow-100 text-yellow-700' },
  { key: 'tipoFuncionario' as const, label: 'Fu', title: 'Funcionário', color: 'bg-orange-100 text-orange-700' },
  { key: 'tipoParteAdversa' as const, label: 'PA', title: 'Parte Adversa', color: 'bg-red-100 text-red-700' },
];

interface PfForm {
  tipoCliente: boolean;
  tipoFornecedor: boolean;
  tipoVendedor: boolean;
  tipoAuxiliar: boolean;
  tipoFuncionario: boolean;
  tipoParteAdversa: boolean;
  receberEmailNf: boolean;
  domicilioExterior: boolean;
  retencaoIss: boolean;
  cpf: string;
  classificacao: string;
  nome: string;
  tratamento: string;
  pastaArqFisico: string;
  cep: string;
  endereco: string;
  numero: string;
  codMunicipio: string;
  complemento: string;
  bairro: string;
  cidade: string;
  uf: string;
  sexo: string;
  email: string;
  estadoCivil: string;
  vendedorParceiro: string;
  telefone: string;
  celular: string;
  dataNascimento: string;
  rg: string;
  orgaoRg: string;
  ctps: string;
  nit: string;
  profissao: string;
  naturalidade: string;
  nacionalidade: string;
  conjuge: string;
  nascimentoConjuge: string;
  nomeMae: string;
  nomePai: string;
  ramoAtividade: string;
  tabelaHonorarios: string;
  valorHora: string;
  indiceCorrecao: string;
  matricula: string;
  observacoes: string;
}

interface PjForm {
  receberEmailNf: boolean;
  domicilioExterior: boolean;
  /** Reforma tributária (NFS-e): códigos do leiaute nacional, "" = não informado. */
  operacaoEnteGov: string;
  enteGov: string;
  enteGovDescricao: string;
  destinatarioServico: string;
  retencaoIss: boolean;
  cnpj: string;
  contribuinte: string;
  classificacao: string;
  razaoSocial: string;
  fantasia: string;
  pastaArqFisico: string;
  cep: string;
  endereco: string;
  numero: string;
  codMunicipio: string;
  complemento: string;
  bairro: string;
  cidade: string;
  uf: string;
  cnae: string;
  email: string;
  site: string;
  telefone: string;
  celular: string;
  vendedorParceiro: string;
  representante: string;
  cargo: string;
  celularRepresentante: string;
  inscricaoEstadual: string;
  inscricaoMunicipal: string;
  codigoContabil: string;
  ramoAtividade: string;
  tabelaHonorarios: string;
  valorHora: string;
  indiceCorrecao: string;
  observacoes: string;
}

const emptyPf: PfForm = {
  tipoCliente: false, tipoFornecedor: false, tipoVendedor: false,
  tipoAuxiliar: false, tipoFuncionario: false, tipoParteAdversa: false,
  receberEmailNf: false, domicilioExterior: false, retencaoIss: false,
  cpf: "", classificacao: "", nome: "", tratamento: "", pastaArqFisico: "",
  cep: "", endereco: "", numero: "", codMunicipio: "", complemento: "",
  bairro: "", cidade: "", uf: "", sexo: "M", email: "", estadoCivil: "",
  vendedorParceiro: "", telefone: "", celular: "", dataNascimento: "",
  rg: "", orgaoRg: "", ctps: "", nit: "", profissao: "", naturalidade: "",
  nacionalidade: "", conjuge: "", nascimentoConjuge: "", nomeMae: "",
  nomePai: "", ramoAtividade: "", tabelaHonorarios: "", valorHora: "",
  indiceCorrecao: "", matricula: "", observacoes: "",
};

const emptyPj: PjForm = {
  receberEmailNf: false, domicilioExterior: false, retencaoIss: false,
  operacaoEnteGov: "", enteGov: "", enteGovDescricao: "", destinatarioServico: "0",
  cnpj: "", contribuinte: "", classificacao: "", razaoSocial: "", fantasia: "",
  pastaArqFisico: "", cep: "", endereco: "", numero: "", codMunicipio: "",
  complemento: "", bairro: "", cidade: "", uf: "", cnae: "", email: "",
  site: "", telefone: "", celular: "", vendedorParceiro: "",
  representante: "", cargo: "", celularRepresentante: "",
  inscricaoEstadual: "", inscricaoMunicipal: "", codigoContabil: "",
  ramoAtividade: "", tabelaHonorarios: "", valorHora: "", indiceCorrecao: "", observacoes: "",
};

interface Documento {
  id: number;
  nome: string;
  tipoDocumento?: string | null;
  observacao?: string | null;
  dataRegistro?: string | null;
  arquivoNome?: string | null;
  arquivoPath?: string | null;
  arquivoMime?: string | null;
  createdAt?: string;
}

interface DocForm {
  nome: string;
  tipoDocumento: string;
  observacao: string;
  dataRegistro: string;
  arquivo: File | null;
}

interface Contato {
  id: number;
  nome: string;
  tipoContato?: string | null;
  financeiro?: boolean;
  financeiroNfe?: boolean;
  cep?: string | null;
  endereco?: string | null;
  complemento?: string | null;
  bairro?: string | null;
  cidade?: string | null;
  uf?: string | null;
  email?: string | null;
  telefone?: string | null;
  celular?: string | null;
  createdAt?: string;
}

interface ContatoForm {
  nome: string;
  tipoContato: string;
  financeiro: boolean;
  financeiroNfe: boolean;
  cep: string;
  endereco: string;
  complemento: string;
  bairro: string;
  cidade: string;
  uf: string;
  email: string;
  telefone: string;
  celular: string;
}

const defaultContatoForm: ContatoForm = {
  nome: '', tipoContato: '', financeiro: false, financeiroNfe: false,
  cep: '', endereco: '', complemento: '', bairro: '', cidade: '', uf: '',
  email: '', telefone: '', celular: '',
};

interface ModuloExclusivo { id: number; nome: string; descricao?: string | null; }
/** Recurso que a Qualidata liga para o cliente (Diários, Anamnese IA, Cobranças...). */
interface RecursoExclusivo { featureKey: string; moduleCode?: string; nome: string; descricao: string; ativo: boolean; }
const NOME_MODULO: Record<string, string> = { juridico: "Jurídico", financeiro: "Financeiro", administrativo: "Administrativo" };
interface ContratoForm {
  statusContrato: string;
  diasTrial: string;
  modAdministrativo: boolean;
  modFinanceiro: boolean;
  modJuridico: boolean;
  processosJuridico: string;
  modDjen: boolean;
  modWhatsapp: boolean;
  modulosExclusivos: number[];
  recursos: string[];
}

interface Filtros {
  grupoId: string;
  uf: string;
  mostrarDesativados: boolean;
  comContratoAtivo: boolean;
}

/** Reforma tributária na NFS-e: mesmos códigos de backend/src/common/fiscal/reforma-tributaria.ts. */
const OPERACOES_ENTE_GOV = [
  ["1", "Fornecimento com pagamento posterior"],
  ["2", "Recebimento do pagamento com fornecimento já realizado"],
  ["3", "Fornecimento com pagamento já realizado"],
  ["4", "Recebimento do pagamento com fornecimento posterior"],
  ["5", "Fornecimento e recebimento do pagamento ao mesmo tempo"],
] as const;
const ENTES_GOV = [["1", "União"], ["2", "Estado"], ["3", "Distrito Federal"], ["4", "Município"], ["9", "Outro"]] as const;
const DESTINATARIOS_SERVICO = [
  ["0", "O próprio tomador"],
  ["1", "Outra pessoa, diferente do tomador e do adquirente"],
  ["2", "O adquirente, diferente do tomador"],
  ["3", "O tomador, diferente do adquirente"],
  ["4", "Tomador, adquirente e destinatário são pessoas diferentes"],
] as const;

const UF_ESTADOS = [
  "AC","AL","AP","AM","BA","CE","DF","ES","GO","MA","MT","MS","MG",
  "PA","PB","PR","PE","PI","RJ","RN","RS","RO","RR","SC","SP","SE","TO",
];

const CadastroPessoasPage: React.FC = () => {
  const pode = usePermission("pessoas");
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const hasJuridico = (user?.modules ?? []).includes('juridico');
  const [items, setItems] = useState<Pessoa[]>([]);
  const [loading, setLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [filtros, setFiltros] = useState<Filtros>({ grupoId: "", uf: "", mostrarDesativados: false, comContratoAtivo: false });
  const [modalOpen, setModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"pf" | "pj">("pf");
  const [pf, setPf] = useState<PfForm>(emptyPf);
  const [pj, setPj] = useState<PjForm>(emptyPj);
  const [editing, setEditing] = useState<Pessoa | null>(null);
  const [saving, setSaving] = useState(false);
  const salvandoRef = useRef(false);
  const [formError, setFormError] = useState("");
  const [cepLoadingPf, setCepLoadingPf] = useState(false);
  const [cepLoadingPj, setCepLoadingPj] = useState(false);
  const [cpfError, setCpfError] = useState("");
  const [cnpjError, setCnpjError] = useState("");
  // Erros de preenchimento aparecem junto do campo (borda em destaque e cursor no campo).
  const campos = useErrosCampos();
  const [busca, setBusca] = useState("");
  const [toast, setToast] = useState<{type: 'success'|'error'|'info'; msg: string} | null>(null);
  const [gruposClientesList, setGruposClientesList] = useState<{id: number; descricao: string}[]>([]);
  const [classificacoes, setClassificacoes] = useState<{id: number; descricao: string}[]>([]);
  const [ramosAtividade, setRamosAtividade] = useState<{id: number; descricao: string}[]>([]);
  const [tabelasHonorarios, setTabelasHonorarios] = useState<{id: number; descricao: string}[]>([]);
  const [indicesCorrecao, setIndicesCorrecao] = useState<string[]>([]);
  const [profissoes, setProfissoes] = useState<{id: number; descricao: string}[]>([]);
  const [editLoading, setEditLoading] = useState(false);
  const { dialog: confirmDialog, askConfirm, closeDialog } = useConfirmDialog();
  const [gruposModal, setGruposModal] = useState<{pessoa: Pessoa; grupos: {id: number; descricao: string}[]} | null>(null);
  const [gruposModalLoading, setGruposModalLoading] = useState(false);
  const [documentosModal, setDocumentosModal] = useState<{pessoa: Pessoa; docs: Documento[]} | null>(null);
  const [documentosModalLoading, setDocumentosModalLoading] = useState(false);
  const [docForm, setDocForm] = useState<DocForm>({ nome: '', tipoDocumento: '', observacao: '', dataRegistro: '', arquivo: null });
  const [docSaving, setDocSaving] = useState(false);
  const [tiposDocumento, setTiposDocumento] = useState<{id: number; descricao: string}[]>([]);
  const [vendedores, setVendedores] = useState<{id: number; nome: string}[]>([]);
  const [editingDoc, setEditingDoc] = useState<Documento | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // ─── Contatos ──────────────────────────────────────────────────────────────
  const [contatosModal, setContatosModal] = useState<{open: boolean; pessoa: Pessoa | null}>({open: false, pessoa: null});
  const [contatos, setContatos] = useState<Contato[]>([]);
  const [contatosLoading, setContatosLoading] = useState(false);
  const [tiposContato, setTiposContato] = useState<{id: number; descricao: string}[]>([]);
  const [editingContato, setEditingContato] = useState<Contato | null>(null);
  const [contatoSaving, setContatoSaving] = useState(false);
  const [contatoForm, setContatoForm] = useState<ContatoForm>(defaultContatoForm);
  const [cepContatoLoading, setCepContatoLoading] = useState(false);

  // ─── Relatório ─────────────────────────────────────────────────────────────
  const [printModal, setPrintModal] = useState<{open: boolean; loading: boolean; pessoa: any | null; contatos: Contato[]}>({ open: false, loading: false, pessoa: null, contatos: [] });

  // ─── Contrato / Módulos ─────────────────────────────────────────────────────
  const defaultContratoForm: ContratoForm = {
    statusContrato: 'ativo', diasTrial: '', modAdministrativo: false,
    modFinanceiro: false, modJuridico: false, processosJuridico: '',
    modDjen: false, modWhatsapp: false, modulosExclusivos: [], recursos: [],
  };
  const [contratoModal, setContratoModal] = useState<{open: boolean; pessoa: Pessoa | null; loading: boolean; saving: boolean}>({ open: false, pessoa: null, loading: false, saving: false });
  const [contratoForm, setContratoForm] = useState<ContratoForm>(defaultContratoForm);
  const [modulosExclusivosList, setModulosExclusivosList] = useState<ModuloExclusivo[]>([]);
  const [recursosList, setRecursosList] = useState<RecursoExclusivo[]>([]);


  const maskCpf = (v: string) => {
    const d = v.replace(/\D/g, "").slice(0, 11);
    if (d.length <= 3) return d;
    if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`;
    if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
    return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
  };

  const maskCnpj = (v: string) => {
    const d = v.replace(/\D/g, "").slice(0, 14);
    if (d.length <= 2) return d;
    if (d.length <= 5) return `${d.slice(0, 2)}.${d.slice(2)}`;
    if (d.length <= 8) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5)}`;
    if (d.length <= 12) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8)}`;
    return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`;
  };

  const validarCpf = (cpf: string) => {
    const d = cpf.replace(/\D/g, "");
    if (d.length !== 11 || /^(\d)\1+$/.test(d)) return false;
    let s = 0;
    for (let i = 0; i < 9; i++) s += parseInt(d[i]) * (10 - i);
    let r = (s * 10) % 11;
    if (r === 10 || r === 11) r = 0;
    if (r !== parseInt(d[9])) return false;
    s = 0;
    for (let i = 0; i < 10; i++) s += parseInt(d[i]) * (11 - i);
    r = (s * 10) % 11;
    if (r === 10 || r === 11) r = 0;
    return r === parseInt(d[10]);
  };

  const validarCnpj = (cnpj: string) => {
    const d = cnpj.replace(/\D/g, "");
    if (d.length !== 14 || /^(\d)\1+$/.test(d)) return false;
    const calc = (len: number) => {
      let s = 0, pos = len - 7;
      for (let i = len; i >= 1; i--) {
        s += parseInt(d[len - i]) * pos--;
        if (pos < 2) pos = 9;
      }
      return s % 11 < 2 ? 0 : 11 - (s % 11);
    };
    return calc(12) === parseInt(d[12]) && calc(13) === parseInt(d[13]);
  };

  const maskPhone = (v: string) => {
    const d = v.replace(/\D/g, "").slice(0, 11);
    if (!d) return "";
    if (d.length <= 2) return `(${d}`;
    if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
    if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
    return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  };

  const buscarCep = async (
    cep: string,
    setLoadingCep: (v: boolean) => void,
    onResult: (d: { logradouro: string; bairro: string; localidade: string; uf: string; ibge: string }) => void,
  ) => {
    const digits = cep.replace(/\D/g, "");
    if (digits.length !== 8) return;
    setLoadingCep(true);
    try {
      const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`);
      if (res.ok) {
        const data = await res.json();
        if (!data.erro) {
          onResult({ logradouro: data.logradouro || "", bairro: data.bairro || "", localidade: data.localidade || "", uf: data.uf || "", ibge: data.ibge || "" });
        }
      }
    } catch { /* silently ignore */ } finally {
      setLoadingCep(false);
    }
  };

  const showToast = (type: 'success'|'error'|'info', msg: string) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 3500);
  };

  const itensFiltrados = useMemo(() => {
    if (!busca.trim()) return items;
    const q = busca.toLowerCase();
    const qDigits = busca.replace(/\D/g, '');
    return items.filter(item => {
      const textoMatch = [item.nome, item.cidade, item.uf, item.email]
        .some(v => String(v ?? '').toLowerCase().includes(q));
      // Para campos com máscara, compara também só os dígitos
      const digitosMatch = qDigits.length > 0 && [item.telefone, item.celular, item.cpfCnpj]
        .some(v => String(v ?? '').replace(/\D/g, '').includes(qDigits));
      return textoMatch || digitosMatch;
    });
  }, [items, busca]);
  const ordem = useOrdenacao(itensFiltrados);

  const load = useCallback(async () => {
    setLoading(true);
    setErroCarga(false);
    try {
      const params = new URLSearchParams();
      if (filtros.grupoId) params.set("grupoId", filtros.grupoId);
      if (filtros.uf) params.set("uf", filtros.uf);
      if (filtros.mostrarDesativados) params.set("desativados", "1");
      if (filtros.comContratoAtivo) params.set("contratoAtivo", "1");
      const res = await api.get(`/v1/pessoas?${params}`);
      setItems(Array.isArray(res.data) ? res.data : res.data.data || []);
    } catch {
      setItems([]);
      setErroCarga(true);
    } finally {
      setLoading(false);
    }
  }, [filtros]);

  useEffect(() => { load(); }, [load]);

  // Abre o modal de novo cadastro automaticamente se veio de outra tela com state.openNew
  useEffect(() => {
    if (location.state?.openNew) {
      openCreate();
      // Limpa o state para não reabrir em re-renders
      navigate(location.pathname, { replace: true, state: {} });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Veio da busca rápida do topo: abre a ficha do cliente escolhido.
  const abrirPessoaId = (location.state as { abrirPessoaId?: number } | null)?.abrirPessoaId;
  useEffect(() => {
    if (!abrirPessoaId) return;
    navigate(location.pathname, { replace: true, state: {} });
    api.get(`/v1/pessoas/${abrirPessoaId}`)
      .then(r => openEdit((r.data?.data ?? r.data) as Pessoa))
      .catch(() => showToast("error", "Não foi possível abrir o cadastro deste cliente."));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abrirPessoaId]);

  useEffect(() => {
    Promise.all([
      api.get('/v1/tabelas/grupos-clientes').then(r => setGruposClientesList(Array.isArray(r.data) ? r.data : r.data.data || [])).catch(() => {}),
      api.get('/v1/tabelas/classificacoes-clientes').then(r => setClassificacoes(Array.isArray(r.data) ? r.data : r.data.data || [])).catch(() => {}),
      api.get('/v1/tabelas/ramos-atividade').then(r => setRamosAtividade(Array.isArray(r.data) ? r.data : r.data.data || [])).catch(() => {}),
      api.get('/v1/tabelas/tabela-honorarios').then(r => setTabelasHonorarios(Array.isArray(r.data) ? r.data : r.data.data || [])).catch(() => {}),
      api.get('/v1/indices-correcao/tipos').then(r => setIndicesCorrecao(Array.isArray(r.data) ? r.data : r.data.data || [])).catch(() => {}),
      api.get('/v1/tabelas/profissoes').then(r => setProfissoes(Array.isArray(r.data) ? r.data : r.data.data || [])).catch(() => {}),
      api.get('/v1/tabelas/tipos-documentos').then(r => setTiposDocumento(Array.isArray(r.data) ? r.data : r.data.data || [])).catch(() => {}),
      api.get('/v1/pessoas?tipoVendedor=true&limit=500').then(r => {
        const lista = Array.isArray(r.data) ? r.data : r.data?.data ?? [];
        setVendedores(lista.map((p: any) => ({ id: p.id, nome: p.nome })));
      }).catch(() => {}),
    ]);
  }, []);

  const openCreate = () => {
    setEditing(null);
    setPf(emptyPf);
    setPj(emptyPj);
    setActiveTab("pf");
    setFormError("");
    setModalOpen(true);
  };

  const openEdit = async (item: Pessoa) => {
    setEditing(item);
    setFormError("");
    setPf(emptyPf);
    setPj(emptyPj);
    setModalOpen(true);
    setEditLoading(true);
    try {
      const res = await api.get(`/v1/pessoas/${item.id}`);
      const d = res.data?.data ?? res.data;
      const tab: "pf" | "pj" = d.tipo === 'pj' ? 'pj' : 'pf';
      setActiveTab(tab);
      const tipoFlags = {
        tipoCliente: d.tipoCliente ?? false,
        tipoFornecedor: d.tipoFornecedor ?? false,
        tipoVendedor: d.tipoVendedor ?? false,
        tipoAuxiliar: d.tipoAuxiliar ?? false,
        tipoFuncionario: d.tipoFuncionario ?? false,
        tipoParteAdversa: d.tipoParteAdversa ?? false,
      };
      const str = (v: any) => v ?? "";
      if (tab === 'pf') {
        setPf({
          ...tipoFlags,
          receberEmailNf: d.receberEmailNf ?? false,
          domicilioExterior: d.domicilioExterior ?? false,
          retencaoIss: d.retencaoIss ?? false,
          cpf: str(d.cpfCnpj),
          classificacao: str(d.classificacao),
          nome: str(d.nome),
          tratamento: str(d.tratamento),
          pastaArqFisico: str(d.pastaArqFisico),
          cep: str(d.cep),
          endereco: str(d.endereco),
          numero: str(d.numero),
          codMunicipio: str(d.codMunicipio),
          complemento: str(d.complemento),
          bairro: str(d.bairro),
          cidade: str(d.cidade),
          uf: str(d.uf),
          sexo: d.sexo ?? "M",
          email: str(d.email),
          estadoCivil: str(d.estadoCivil),
          vendedorParceiro: str(d.vendedorParceiro),
          telefone: str(d.telefone),
          celular: str(d.celular),
          dataNascimento: str(d.dataNascimento),
          rg: str(d.rg),
          orgaoRg: str(d.orgaoRg),
          ctps: str(d.ctps),
          nit: str(d.nit),
          profissao: str(d.profissao),
          naturalidade: str(d.naturalidade),
          nacionalidade: str(d.nacionalidade),
          conjuge: str(d.conjuge),
          nascimentoConjuge: str(d.nascimentoConjuge),
          nomeMae: str(d.nomeMae),
          nomePai: str(d.nomePai),
          ramoAtividade: str(d.ramoAtividade),
          tabelaHonorarios: str(d.tabelaHonorarios),
          valorHora: str(d.valorHora),
          indiceCorrecao: str(d.indiceCorrecao),
          matricula: str(d.matricula),
          observacoes: str(d.observacoes),
        });
      } else {
        setPf((p) => ({ ...p, ...tipoFlags }));
        setPj({
          receberEmailNf: d.receberEmailNf ?? false,
          domicilioExterior: d.domicilioExterior ?? false,
          operacaoEnteGov: String(d.operacaoEnteGov ?? ""),
          enteGov: String(d.enteGov ?? ""),
          enteGovDescricao: str(d.enteGovDescricao),
          destinatarioServico: String(d.destinatarioServico ?? 0),
          retencaoIss: d.retencaoIss ?? false,
          cnpj: str(d.cpfCnpj),
          contribuinte: str(d.contribuinte),
          classificacao: str(d.classificacao),
          razaoSocial: str(d.razaoSocial),
          fantasia: str(d.fantasia),
          pastaArqFisico: str(d.pastaArqFisico),
          cep: str(d.cep),
          endereco: str(d.endereco),
          numero: str(d.numero),
          codMunicipio: str(d.codMunicipio),
          complemento: str(d.complemento),
          bairro: str(d.bairro),
          cidade: str(d.cidade),
          uf: str(d.uf),
          cnae: str(d.cnae),
          email: str(d.email),
          site: str(d.site),
          telefone: str(d.telefone),
          celular: str(d.celular),
          vendedorParceiro: str(d.vendedorParceiro),
          representante: str(d.representante),
          cargo: str(d.cargo),
          celularRepresentante: str(d.celularRepresentante),
          inscricaoEstadual: str(d.inscricaoEstadual),
          inscricaoMunicipal: str(d.inscricaoMunicipal),
          codigoContabil: str(d.codigoContabil),
          ramoAtividade: str(d.ramoAtividade),
          tabelaHonorarios: str(d.tabelaHonorarios),
          valorHora: str(d.valorHora),
          indiceCorrecao: str(d.indiceCorrecao),
          observacoes: str(d.observacoes),
        });
      }
    } catch {
      setFormError("Erro ao carregar os dados. Tente novamente.");
    } finally {
      setEditLoading(false);
    }
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditing(null);
    setFormError("");
    campos.limparTodos();
  };

  const checarDocumentoRepetido = async (documento: string, setErro: (m: string) => void) => {
    const repetido = await verificarDocumentoRepetido(documento, editing?.id);
    if (repetido) { setErro(repetido.curto); setFormError(repetido.mensagem); }
    else setFormError((atual) => (/^Este (CPF|CNPJ) já está cadastrado/.test(atual) ? "" : atual));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    // Evita gravar duas vezes com clique duplo em Salvar.
    if (salvandoRef.current) return;
    // Confere os campos obrigatórios antes de enviar: o erro aparece no próprio campo.
    const tudoCerto = activeTab === "pf"
      ? campos.validar({ cpf: cpfError || undefined, nome: !pf.nome.trim() && "Informe o nome.", email: !emailValido(pf.email) && "E-mail inválido. Ex.: nome@dominio.com" })
      : campos.validar({ cnpj: cnpjError || undefined, razaoSocial: !pj.razaoSocial.trim() && "Informe a razão social.", email: !emailValido(pj.email) && "E-mail inválido. Ex.: contato@empresa.com" });
    if (!tudoCerto) return;
    if (activeTab === "pj" && pj.operacaoEnteGov && !pj.enteGov) {
      setFormError("Informe o ente governamental da operação.");
      return;
    }
    if (activeTab === "pj" && pj.enteGov === "9" && !pj.enteGovDescricao.trim()) {
      setFormError("Descreva o ente governamental.");
      return;
    }
    salvandoRef.current = true;
    setSaving(true);
    setFormError("");
    try {
      const tipoFlags = {
        tipoCliente: pf.tipoCliente,
        tipoFornecedor: pf.tipoFornecedor,
        tipoVendedor: pf.tipoVendedor,
        tipoAuxiliar: pf.tipoAuxiliar,
        tipoFuncionario: pf.tipoFuncionario,
        tipoParteAdversa: pf.tipoParteAdversa,
      };
      const body = activeTab === "pf"
        ? { tipo: "pf", ...pf }
        : { tipo: "pj", ...pj, ...tipoFlags };
      const returnTo = location.state?.returnTo as string | undefined;
      if (editing) {
        await api.put(`/v1/pessoas/${editing.id}`, body);
        closeModal(); load();
        showToast('success', 'Registro alterado com sucesso!');
      } else {
        await api.post('/v1/pessoas', body);
        closeModal(); load();
        showToast('success', 'Registro cadastrado com sucesso!');
        if (returnTo) {
          setTimeout(() => navigate(returnTo), 1200);
        }
      }
    } catch (err: any) {
      const msg = err?.response?.data?.message || "Erro ao salvar. Tente novamente.";
      // Documento repetido: a mensagem vai para o campo de CPF/CNPJ.
      if (typeof msg === "string" && /\b(CPF|CNPJ)\b/.test(msg)) {
        const campo = activeTab === "pf" ? "cpf" : "cnpj";
        (campo === "cpf" ? setCpfError : setCnpjError)(msg);
        campos.marcar(campo, msg);
      }
      setFormError(msg);
    } finally {
      salvandoRef.current = false;
      setSaving(false);
    }
  };

  const handleDelete = (item: Pessoa) => {
    askConfirm({
      message: 'Deseja excluir esse registro?',
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.delete(`/v1/pessoas/${item.id}`);
            load();
            showToast('success', `"${item.nome}" foi desativado com sucesso.`);
          } catch {
            showToast('error', 'Erro ao desativar o registro. Tente novamente.');
          }
        } finally {
          closeDialog();
        }
      },
    });
  };

  const handleReactivate = (item: Pessoa) => {
    askConfirm({
      title: 'Confirmar reativação',
      message: 'Deseja reativar esse registro?',
      confirmLabel: 'Reativar',
      variant: 'warning',
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.patch(`/v1/pessoas/${item.id}/reativar`);
            load();
            showToast('success', `"${item.nome}" foi reativado com sucesso!`);
          } catch {
            showToast('error', 'Erro ao reativar o registro. Tente novamente.');
          }
        } finally {
          closeDialog();
        }
      },
    });
  };

  const openGruposModal = async (pessoa: Pessoa) => {
    setGruposModalLoading(true);
    setGruposModal({ pessoa, grupos: [] });
    try {
      const res = await api.get(`/v1/pessoas/${pessoa.id}/grupos`);
      const grupos = Array.isArray(res.data) ? res.data : res.data.data || [];
      setGruposModal({ pessoa, grupos });
    } catch {
      setGruposModal({ pessoa, grupos: [] });
    } finally {
      setGruposModalLoading(false);
    }
  };

  const handleAddGrupo = async (grupoId: number) => {
    if (!gruposModal) return;
    try {
      await api.post(`/v1/pessoas/${gruposModal.pessoa.id}/grupos/${grupoId}`);
      const grupo = gruposClientesList.find(g => g.id === grupoId);
      if (grupo) setGruposModal(m => m ? { ...m, grupos: [...m.grupos, grupo] } : m);
    } catch {
      showToast('error', 'Erro ao adicionar ao grupo.');
    }
  };

  const handleRemoveGrupo = async (grupoId: number) => {
    if (!gruposModal) return;
    try {
      await api.delete(`/v1/pessoas/${gruposModal.pessoa.id}/grupos/${grupoId}`);
      setGruposModal(m => m ? { ...m, grupos: m.grupos.filter(g => g.id !== grupoId) } : m);
    } catch {
      showToast('error', 'Erro ao remover do grupo.');
    }
  };

  const openDocumentosModal = async (pessoa: Pessoa) => {
    setDocumentosModalLoading(true);
    setDocumentosModal({ pessoa, docs: [] });
    setDocForm({ nome: '', tipoDocumento: '', observacao: '', dataRegistro: '', arquivo: null });
    try {
      const res = await api.get(`/v1/pessoas/${pessoa.id}/documentos?categoria=geral`);
      const docs = Array.isArray(res.data) ? res.data : res.data.data || [];
      setDocumentosModal({ pessoa, docs });
    } catch {
      setDocumentosModal({ pessoa, docs: [] });
    } finally {
      setDocumentosModalLoading(false);
    }
  };

  const handleSaveDocumento = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!documentosModal || !docForm.nome.trim()) return;
    setDocSaving(true);
    try {
      const formData = new FormData();
      formData.append('nome', docForm.nome.trim());
      if (docForm.tipoDocumento) formData.append('tipoDocumento', docForm.tipoDocumento);
      if (docForm.dataRegistro) formData.append('dataRegistro', docForm.dataRegistro);
      if (docForm.arquivo) formData.append('arquivo', docForm.arquivo);
      const pessoaId = documentosModal.pessoa.id;
      if (editingDoc) {
        const res = await api.patch(`/v1/pessoas/${pessoaId}/documentos/${editingDoc.id}`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        const updated = res.data?.data ?? res.data;
        setDocumentosModal(m => m ? { ...m, docs: m.docs.map(d => d.id === editingDoc.id ? updated : d) } : m);
        setEditingDoc(null);
        showToast('success', 'Documento atualizado com sucesso!');
      } else {
        const res = await api.post(`/v1/pessoas/${pessoaId}/documentos`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        const novoDoc = res.data?.data ?? res.data;
        setDocumentosModal(m => m ? { ...m, docs: [novoDoc, ...m.docs] } : m);
        showToast('success', 'Documento adicionado com sucesso!');
      }
      setDocForm({ nome: '', tipoDocumento: '', observacao: '', dataRegistro: '', arquivo: null });
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch {
      showToast('error', 'Erro ao salvar o documento.');
    } finally {
      setDocSaving(false);
    }
  };

  const handleEditDoc = (doc: Documento) => {
    setEditingDoc(doc);
    const dataFallback = doc.dataRegistro || (doc.createdAt ? new Date(doc.createdAt).toISOString().split('T')[0] : '');
    setDocForm({ nome: doc.nome, tipoDocumento: doc.tipoDocumento || '', observacao: '', dataRegistro: dataFallback, arquivo: null });
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleRemoveDocumento = (docId: number) => {
    if (!documentosModal) return;
    askConfirm({
      message: 'Deseja excluir esse documento?',
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.delete(`/v1/pessoas/${documentosModal.pessoa.id}/documentos/${docId}`);
            setDocumentosModal(m => m ? { ...m, docs: m.docs.filter(d => d.id !== docId) } : m);
            showToast('success', 'Documento removido.');
          } catch {
            showToast('error', 'Erro ao remover o documento.');
          }
        } finally {
          closeDialog();
        }
      },
    });
  };

  const handleAbrirDocumento = async (docId: number) => {
    if (!documentosModal) return;
    try {
      const r = await api.get(`/v1/pessoas/${documentosModal.pessoa.id}/documentos/${docId}/arquivo`, { responseType: 'blob' });
      const url = URL.createObjectURL(r.data);
      window.open(url, '_blank');
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch {
      showToast('error', 'Não foi possível abrir o arquivo.');
    }
  };

  const downloadDocumento = (pessoaId: number | string, docId: number, nome: string) => {
    const url = `${import.meta.env.VITE_API_URL || ''}/api/v1/pessoas/${pessoaId}/documentos/${docId}/arquivo`;
    const a = document.createElement('a');
    a.href = url;
    a.download = nome || 'arquivo';
    a.target = '_blank';
    a.click();
  };

  // ─── Contatos ──────────────────────────────────────────────────────────────

  const buscarCepContato = async (cep: string) => {
    const digits = cep.replace(/\D/g, '');
    if (digits.length !== 8) return;
    setCepContatoLoading(true);
    try {
      const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`);
      const data = await res.json();
      if (!data.erro) {
        setContatoForm(f => ({
          ...f,
          endereco: data.logradouro || '',
          bairro: data.bairro || '',
          cidade: data.localidade || '',
          uf: data.uf || '',
        }));
      }
    } catch { /* silent */ } finally {
      setCepContatoLoading(false);
    }
  };

  const maskCep = (v: string) => {
    const d = v.replace(/\D/g, '').slice(0, 8);
    if (d.length <= 5) return d;
    return `${d.slice(0, 5)}-${d.slice(5)}`;
  };

  const openContatosModal = async (pessoa: Pessoa) => {
    setContatosModal({ open: true, pessoa });
    setEditingContato(null);
    setContatoForm(defaultContatoForm);
    setContatosLoading(true);
    try {
      const [res, tiposRes] = await Promise.all([
        api.get(`/v1/pessoas/${pessoa.id}/contatos`),
        api.get('/v1/tabelas/tipos-contato').catch(() => ({ data: [] })),
      ]);
      setContatos(Array.isArray(res.data) ? res.data : res.data.data || []);
      setTiposContato(Array.isArray(tiposRes.data) ? tiposRes.data : tiposRes.data.data || []);
    } catch {
      setContatos([]);
    } finally {
      setContatosLoading(false);
    }
  };

  const handleSaveContato = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contatosModal.pessoa || !contatoForm.nome.trim()) return;
    setContatoSaving(true);
    try {
      const pessoaId = contatosModal.pessoa.id;
      const payload = {
        ...contatoForm,
        nome: contatoForm.nome.trim(),
        tipoContato: contatoForm.tipoContato || null,
      };
      if (editingContato) {
        const res = await api.put(`/v1/pessoas/${pessoaId}/contatos/${editingContato.id}`, payload);
        const updated: Contato = res.data?.data ?? res.data;
        setContatos(prev => prev.map(c => c.id === editingContato.id ? updated : c));
        setEditingContato(null);
        showToast('success', 'Contato atualizado com sucesso!');
      } else {
        const res = await api.post(`/v1/pessoas/${pessoaId}/contatos`, payload);
        const novo: Contato = res.data?.data ?? res.data;
        setContatos(prev => [...prev, novo].sort((a, b) => a.nome.localeCompare(b.nome)));
        showToast('success', 'Contato adicionado com sucesso!');
      }
      setContatoForm(defaultContatoForm);
    } catch {
      showToast('error', 'Erro ao salvar o contato.');
    } finally {
      setContatoSaving(false);
    }
  };

  const handleEditContato = (contato: Contato) => {
    setEditingContato(contato);
    setContatoForm({
      nome: contato.nome,
      tipoContato: contato.tipoContato || '',
      financeiro: contato.financeiro ?? false,
      financeiroNfe: contato.financeiroNfe ?? false,
      cep: contato.cep || '',
      endereco: contato.endereco || '',
      complemento: contato.complemento || '',
      bairro: contato.bairro || '',
      cidade: contato.cidade || '',
      uf: contato.uf || '',
      email: contato.email || '',
      telefone: contato.telefone || '',
      celular: contato.celular || '',
    });
  };

  const handleRemoveContato = (contatoId: number) => {
    if (!contatosModal.pessoa) return;
    askConfirm({
      message: 'Deseja excluir esse contato?',
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.delete(`/v1/pessoas/${contatosModal.pessoa!.id}/contatos/${contatoId}`);
            setContatos(prev => prev.filter(c => c.id !== contatoId));
            showToast('success', 'Contato removido.');
          } catch {
            showToast('error', 'Erro ao remover o contato.');
          }
        } finally {
          closeDialog();
        }
      },
    });
  };

  const handleBoasVindas = (item: Pessoa) => {
    if (!item.email) {
      setToast({ type: 'error', msg: `${item.nome} não possui e-mail cadastrado.` });
      setTimeout(() => setToast(null), 4000);
      return;
    }
    askConfirm({
      title: 'Confirmar envio',
      message: `Deseja enviar o e-mail de boas-vindas para ${item.nome}?\n\nO e-mail será enviado para: ${item.email}`,
      confirmLabel: 'Enviar',
      variant: 'warning',
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            const res = await api.post(`/v1/pessoas/${item.id}/boas-vindas`);
            const msg = res.data?.data?.message ?? res.data?.message ?? 'E-mail de boas-vindas enviado!';
            setToast({ type: 'success', msg });
          } catch (err: any) {
            const errMsg = err?.response?.data?.message || 'Erro ao enviar e-mail de boas-vindas.';
            setToast({ type: 'error', msg: errMsg });
          }
          setTimeout(() => setToast(null), 5000);
        } finally {
          closeDialog();
        }
      },
    });
  };

  const handlePrintPessoa = async (item: Pessoa) => {
    setPrintModal({ open: true, loading: true, pessoa: null, contatos: [] });
    try {
      const [pessoaRes, contatosRes] = await Promise.all([
        api.get(`/v1/pessoas/${item.id}`),
        api.get(`/v1/pessoas/${item.id}/contatos`).catch(() => ({ data: [] })),
      ]);
      const p = pessoaRes.data?.data ?? pessoaRes.data;
      const contatosRaw = contatosRes.data;
      const contatosData: Contato[] = Array.isArray(contatosRaw) ? contatosRaw : contatosRaw?.data || [];
      setPrintModal({ open: true, loading: false, pessoa: p, contatos: contatosData });
    } catch {
      showToast('error', 'Erro ao carregar dados do registro.');
      setPrintModal({ open: false, loading: false, pessoa: null, contatos: [] });
    }
  };

  const handleDoPrint = () => {
    const p = printModal.pessoa;
    if (!p) return;
    const isPj = p.tipo === 'pj' || !!(p.cnpj) || ((p.cpfCnpj || '').replace(/\D/g, '').length > 11);
    const tiposBadges = TIPO_BADGES.filter(b => p[b.key]).map(b => `<span class="badge">${b.title}</span>`).join('');
    const contatosHTML = printModal.contatos.length > 0
      ? `<table><thead><tr><th>Nome</th><th>Tipo</th><th>Financeiro</th><th>E-mail</th><th>Telefone</th><th>Celular</th></tr></thead><tbody>${
          printModal.contatos.map(c => `<tr><td>${c.nome||'—'}</td><td>${c.tipoContato||'—'}</td><td>${c.financeiro?'Sim':'Não'}</td><td>${c.email||'—'}</td><td>${c.telefone||'—'}</td><td>${c.celular||'—'}</td></tr>`).join('')
        }</tbody></table>`
      : `<p class="empty">Nenhum contato cadastrado.</p>`;
    const now = new Date().toLocaleString('pt-BR');
    const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"/><title>Cadastro: ${p.nome||p.razaoSocial||''}</title>
<style>*{box-sizing:border-box;margin:0;padding:0}body{font-family:Arial,sans-serif;font-size:12px;color:#222;padding:28px}
.header-bar{display:flex;justify-content:space-between;align-items:center;margin-bottom:20px;padding-bottom:12px;border-bottom:2px solid ${cor.brand600}}
.system-name{font-size:22px;font-weight:800;color:${cor.brand600};letter-spacing:-0.5px}
h1{font-size:17px;color:#111;margin-bottom:3px}.subtitle{font-size:11px;color:#888;margin-bottom:12px}
.tipos{margin-bottom:14px}.badge{display:inline-block;background:${cor.brand100};color:${cor.brand800};border-radius:9999px;padding:2px 9px;font-size:10px;font-weight:700;margin-right:4px}
h2{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:#555;border-bottom:1px solid #ddd;padding-bottom:4px;margin:18px 0 10px}
.grid{display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px 16px;margin-bottom:4px}
.field label{font-size:9px;font-weight:700;text-transform:uppercase;color:#999;display:block;margin-bottom:2px}.field span{font-size:12px;color:#222}
table{width:100%;border-collapse:collapse;margin-top:6px;font-size:11px}th{background:${cor.gray100};text-align:left;padding:5px 8px;font-size:9px;text-transform:uppercase;color:#666;border:1px solid #ddd}
td{padding:5px 8px;border:1px solid ${cor.gray200}}tr:nth-child(even) td{background:${cor.gray50}}
.empty{color:#aaa;font-style:italic;font-size:11px;margin-top:6px}
.footer{margin-top:28px;font-size:10px;color:#bbb;text-align:right;border-top:1px solid #eee;padding-top:8px}
</style></head><body>
<div class="header-bar"><div class="system-name">GlobalOffice</div></div>
<h1>${p.nome||p.razaoSocial||'—'}</h1>
<div class="subtitle">Cadastro de ${isPj?'Pessoa Jurídica':'Pessoa Física'} · ID ${p.id}</div>
${tiposBadges ? `<div class="tipos">${tiposBadges}</div>` : ''}
<h2>Dados Gerais</h2>
<div class="grid">
  <div class="field"><label>${isPj?'Razão Social':'Nome'}</label><span>${p.nome||p.razaoSocial||'—'}</span></div>
  ${isPj ? `<div class="field"><label>Fantasia</label><span>${p.fantasia||'—'}</span></div>` : `<div class="field"><label>Tratamento</label><span>${p.tratamento||'—'}</span></div>`}
  <div class="field"><label>${isPj?'CNPJ':'CPF'}</label><span>${p.cpfCnpj||p.cnpj||p.cpf||'—'}</span></div>
  ${isPj ? `<div class="field"><label>Insc. Estadual</label><span>${p.inscricaoEstadual||'—'}</span></div><div class="field"><label>Insc. Municipal</label><span>${p.inscricaoMunicipal||'—'}</span></div><div class="field"><label>CNAE</label><span>${p.cnae||'—'}</span></div>` : `<div class="field"><label>RG</label><span>${p.rg||'—'}</span></div><div class="field"><label>Nascimento</label><span>${p.dataNascimento||'—'}</span></div><div class="field"><label>Sexo</label><span>${p.sexo==='M'?'Masculino':p.sexo==='F'?'Feminino':'—'}</span></div>`}
  <div class="field"><label>E-mail</label><span>${p.email||'—'}</span></div>
  <div class="field"><label>Telefone</label><span>${p.telefone||'—'}</span></div>
  <div class="field"><label>Celular</label><span>${p.celular||'—'}</span></div>
  <div class="field"><label>Ramo de Atividade</label><span>${p.ramoAtividade||'—'}</span></div>
  <div class="field"><label>Retenção ISS</label><span>${p.retencaoIss?'Sim':'Não'}</span></div>
</div>
<h2>Endereço</h2>
<div class="grid">
  <div class="field"><label>CEP</label><span>${p.cep||'—'}</span></div>
  <div class="field"><label>Endereço</label><span>${[p.endereco,p.numero].filter(Boolean).join(', ')||'—'}</span></div>
  <div class="field"><label>Complemento</label><span>${p.complemento||'—'}</span></div>
  <div class="field"><label>Bairro</label><span>${p.bairro||'—'}</span></div>
  <div class="field"><label>Cidade</label><span>${p.cidade||'—'}</span></div>
  <div class="field"><label>UF</label><span>${p.uf||'—'}</span></div>
</div>
${isPj && (p.representante||p.cargo) ? `<h2>Representante</h2><div class="grid"><div class="field"><label>Nome</label><span>${p.representante||'—'}</span></div><div class="field"><label>Cargo</label><span>${p.cargo||'—'}</span></div><div class="field"><label>Celular</label><span>${p.celularRepresentante||'—'}</span></div></div>` : ''}
<h2>Contatos</h2>${contatosHTML}
<div class="footer">Gerado em ${now} · GlobalOffice</div>
</body></html>`;
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.top = '-9999px';
    iframe.style.left = '-9999px';
    iframe.style.width = '210mm';
    iframe.style.height = '297mm';
    document.body.appendChild(iframe);
    const iDoc = iframe.contentWindow!.document;
    iDoc.open();
    iDoc.write(htmlSeguro(html));
    iDoc.close();
    setTimeout(() => {
      iframe.contentWindow!.focus();
      iframe.contentWindow!.print();
      setTimeout(() => document.body.removeChild(iframe), 2000);
    }, 300);
  };

  const openContratoModal = async (pessoa: Pessoa) => {
    setContratoModal({ open: true, pessoa, loading: true, saving: false });
    setContratoForm(defaultContratoForm);
    try {
      const [contratoRes, modulosRes] = await Promise.all([
        api.get(`/v1/pessoas/${pessoa.id}/contrato`),
        api.get('/v1/pessoas/modulos-exclusivos/list'),
      ]);
      const raw = contratoRes.data?.data ?? contratoRes.data;
      const contrato = raw?.contrato;
      const assignedIds: number[] = raw?.assignedIds || [];
      const modulos: ModuloExclusivo[] = Array.isArray(modulosRes.data) ? modulosRes.data : modulosRes.data?.data || [];
      setModulosExclusivosList(modulos);
      const recursos: RecursoExclusivo[] = raw?.recursos || [];
      setRecursosList(recursos);
      const recursosLigados = recursos.filter(r => r.ativo).map(r => r.featureKey);
      setContratoForm(f => ({ ...f, recursos: recursosLigados }));
      if (contrato) {
        setContratoForm({
          statusContrato: contrato.statusContrato || 'ativo',
          diasTrial: contrato.diasTrial ? String(contrato.diasTrial) : '',
          modAdministrativo: contrato.modAdministrativo || false,
          modFinanceiro: contrato.modFinanceiro || false,
          modJuridico: contrato.modJuridico || false,
          processosJuridico: contrato.processosJuridico ? String(contrato.processosJuridico) : '',
          modDjen: contrato.modDjen || false,
          modWhatsapp: contrato.modWhatsapp || false,
          modulosExclusivos: assignedIds,
          recursos: recursosLigados,
        });
      }
    } catch {
      showToast('error', 'Erro ao carregar configuração de contrato.');
    } finally {
      setContratoModal(m => ({ ...m, loading: false }));
    }
  };

  const saveContrato = async () => {
    if (!contratoModal.pessoa) return;
    setContratoModal(m => ({ ...m, saving: true }));
    try {
      await api.post(`/v1/pessoas/${contratoModal.pessoa.id}/contrato`, {
        statusContrato: contratoForm.statusContrato,
        diasTrial: contratoForm.diasTrial ? Number(contratoForm.diasTrial) : null,
        modAdministrativo: contratoForm.modAdministrativo,
        modFinanceiro: contratoForm.modFinanceiro,
        modJuridico: contratoForm.modJuridico,
        processosJuridico: contratoForm.processosJuridico ? Number(contratoForm.processosJuridico) : null,
        modDjen: contratoForm.modDjen,
        modWhatsapp: contratoForm.modWhatsapp,
        modulosExclusivos: contratoForm.modulosExclusivos,
        recursos: contratoForm.recursos,
      });
      showToast('success', 'Configuração salva com sucesso!');
      setContratoModal(m => ({ ...m, open: false }));
    } catch {
      showToast('error', 'Erro ao salvar. Tente novamente.');
    } finally {
      setContratoModal(m => ({ ...m, saving: false }));
    }
  };

  const iconBtn = (icon: React.ReactNode, title: string, onClick: () => void) => (
    <button
      onClick={onClick}
      className={iconBtnCls}
      title={title}
    >
      {icon}
    </button>
  );

  return (
    <div>
      {/* Toast de notificação */}
      {toast && (
        <div className={`fixed bottom-6 right-6 z-aviso flex items-center gap-3 px-5 py-3 rounded-2xl shadow-xl text-white text-sm font-medium animate-fade-in transition-all ${toast.type === 'success' ? 'bg-green-500' : 'bg-red-500'}`}>
          {toast.type === 'success' ? <CheckCircle size={18} /> : <AlertCircle size={18} />}
          {toast.msg}
        </div>
      )}

      <ConfirmDialog
        open={confirmDialog.open}
        title={confirmDialog.title}
        message={confirmDialog.message}
        confirmLabel={confirmDialog.confirmLabel}
        variant={confirmDialog.variant}
        onConfirm={confirmDialog.onConfirm}
        onCancel={closeDialog}
      />
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">
            Cadastro de Pessoas
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{items.length} pessoa(s) cadastrada(s)</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setFiltros({ grupoId: "", uf: "", mostrarDesativados: false, comContratoAtivo: false })} className="flex items-center gap-2 px-4 py-2 border border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700 rounded-xl transition text-sm font-medium">
            <Eraser size={15} /> Apagar filtro
          </button>
          {pode.canCreate && <button onClick={openCreate} className="flex items-center gap-2 px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white rounded-xl transition text-sm font-medium">
            <Plus size={16} />
            Novo
          </button>}
        </div>
      </div>

      {/* Filtros */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-4 mb-5">
        <div className="flex flex-wrap gap-4 items-end">
          <div className="flex-1 min-w-[180px]">
            <label htmlFor="cadastro-pessoas-grupos-de-clientes" className={labelCls}>Grupos de clientes</label>
            <select id="cadastro-pessoas-grupos-de-clientes" value={filtros.grupoId} onChange={(e) => setFiltros((p) => ({ ...p, grupoId: e.target.value }))} className={selectCls}>
              <option value="">-- Selecione --</option>
              {gruposClientesList.map(g => <option key={g.id} value={String(g.id)}>{g.descricao}</option>)}
            </select>
          </div>
          <div className="w-28">
            <label htmlFor="cadastro-pessoas-uf" className={labelCls}>UF</label>
            <select id="cadastro-pessoas-uf" value={filtros.uf} onChange={(e) => setFiltros((p) => ({ ...p, uf: e.target.value }))} className={selectCls}>
              <option value="">Todas</option>
              {UF_ESTADOS.map((uf) => <option key={uf} value={uf}>{uf}</option>)}
            </select>
          </div>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={filtros.mostrarDesativados} onChange={(e) => setFiltros((p) => ({ ...p, mostrarDesativados: e.target.checked }))} className="w-4 h-4 text-brand-600 rounded" />
            <span className="text-sm text-gray-700 dark:text-gray-300">Mostrar desativados</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={filtros.comContratoAtivo} onChange={(e) => setFiltros((p) => ({ ...p, comContratoAtivo: e.target.checked }))} className="w-4 h-4 text-brand-600 rounded" />
            <span className="text-sm text-gray-700 dark:text-gray-300">Com contrato ativo</span>
          </label>
        </div>
      </div>

      {/* Busca rápida */}
      <div className="mb-4 relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input
          type="text"
          placeholder="Pesquisar em todos os campos..."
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

      {/* Tabela */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
        {loading ? (
          <EsqueletoTabela colunas={3} />
        ) : erroCarga ? (
          <ErroCarregamento aoTentarDeNovo={() => load()} />
        ) : items.length === 0 ? (
          <ListaVazia icone={<Users size={36} strokeWidth={1.5} />} titulo="Nenhuma pessoa cadastrada" acao={pode.canCreate ? { rotulo: "Cadastrar pessoa", aoClicar: openCreate } : undefined} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  {([
                    ["Nome / Razão Social", "nome"], ["CPF / CNPJ", "cpfCnpj"], ["Cidade", "cidade"], ["UF", "uf"],
                    ["Celular", "celular"], ["eMail", "email"], ["Opção", null], ["Ret. ISS", "retencaoIss"],
                    ["Id", "id"], ["Ações", null],
                  ] as [string, string | null][]).map(([h, campo]) => (
                    <ThOrdenavel key={h} ordem={ordem} campo={campo} className={h === "Id" ? thIdCls : h === "Ações" ? thAcoesCls + " !w-36 !text-center" : "px-3 py-4 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider whitespace-nowrap text-left"}>{h}</ThOrdenavel>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {ordem.itens.map((item) => (
                  <tr key={item.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/50 transition">
                    <td className="px-3 py-3 text-sm font-medium text-gray-800 dark:text-white max-w-[220px] break-words">{item.nome}</td>
                    <td className="px-3 py-3 text-sm text-gray-500 dark:text-gray-400 whitespace-nowrap">{item.cpfCnpj || "—"}</td>
                    <td className="px-3 py-3 text-sm text-gray-500 dark:text-gray-400 whitespace-nowrap">{item.cidade || "—"}</td>
                    <td className="px-3 py-3 text-sm text-gray-500 dark:text-gray-400 whitespace-nowrap">{item.uf || "—"}</td>
                    <td className="px-3 py-3 text-sm text-gray-500 dark:text-gray-400 whitespace-nowrap">{item.celular || "—"}</td>
                    <td className="px-3 py-3 text-sm text-gray-500 dark:text-gray-400 max-w-[200px] break-all">{item.email || "—"}</td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap gap-1">
                        {TIPO_BADGES.filter(t => item[t.key] && (t.key !== 'tipoParteAdversa' || hasJuridico)).length === 0
                          ? <span className="text-sm text-gray-400">—</span>
                          : TIPO_BADGES.filter(t => item[t.key] && (t.key !== 'tipoParteAdversa' || hasJuridico)).map(t => (
                            <span key={t.key} title={t.title} className={`inline-flex items-center justify-center min-w-[22px] h-[22px] px-1 rounded-full text-2xs font-bold ${t.color}`}>
                              {t.label}
                            </span>
                          ))
                        }
                      </div>
                    </td>
                    <td className="px-3 py-3 text-sm text-gray-500 dark:text-gray-400">{item.retencaoIss ? "Sim" : "Não"}</td>
                    <td className={tdIdCls}><IdBadge id={item.id} /></td>
                    <td className={tdAcoesCls}>
                      <div className="grid grid-cols-4 gap-1 w-fit">
                        {iconBtn(<Pencil size={13} />, "Editar", () => openEdit(item))}
                        {item.ativo === false
                          ? iconBtn(<RefreshCw size={13} />, "Reativar", () => handleReactivate(item))
                          : iconBtn(<Trash2 size={13} />, "Desativar", () => handleDelete(item))
                        }
                        {iconBtn(<FileText size={13} />, "Documentos", () => openDocumentosModal(item))}
                        {iconBtn(<Phone size={13} />, "Contatos", () => openContatosModal(item))}
                        {iconBtn(<Users size={13} />, "Membro de grupos", () => openGruposModal(item))}
                        {iconBtn(<BarChart2 size={13} />, "Relatório de cadastro", () => handlePrintPessoa(item))}
                        {iconBtn(<Mail size={13} />, "eMail de boas vindas", () => handleBoasVindas(item))}
                        {user?.isMasterTenant && iconBtn(<Settings size={13} />, "Configurar produtos contratados", () => openContratoModal(item))}
                        {!user?.isMasterTenant && iconBtn(<ClipboardList size={13} />, "Distribuir tarefas", () => showToast("info", "Distribuir tarefas ainda está em desenvolvimento."))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Documentos */}
      {documentosModal && (
        <Janela aoFechar={() => setDocumentosModal(null)} className="fixed inset-0 bg-black/50 z-janela flex items-start justify-center pt-8 px-4 pb-4 overflow-y-auto">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-3xl flex flex-col gap-0">
            {/* Cabeçalho */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-gray-700">
              <h2 className="text-base font-semibold text-gray-800 dark:text-white flex items-center gap-2">
                <FileText size={17} className="text-brand-500" />
                Documentos — {documentosModal.pessoa.nome}
              </h2>
              <button aria-label="Fechar" onClick={() => setDocumentosModal(null)} className="text-gray-400 hover:text-gray-600"><X size={18} /></button>
            </div>

            {/* Formulário de inclusão */}
            <form onSubmit={handleSaveDocumento} className="px-6 pt-5 pb-4 border-b border-gray-100 dark:border-gray-700">
              <div className="flex items-center justify-between mb-3">
                <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                  {editingDoc ? `Editando: ${editingDoc.nome}` : 'Adicionar novo documento'}
                </p>
                {editingDoc && (
                  <button type="button" onClick={() => { setEditingDoc(null); setDocForm({ nome: '', tipoDocumento: '', observacao: '', dataRegistro: '', arquivo: null }); if (fileInputRef.current) fileInputRef.current.value = ''; }} className="text-xs text-gray-400 hover:text-gray-600 flex items-center gap-1">
                    <X size={12} /> Cancelar edição
                  </button>
                )}
              </div>
              <div className="grid grid-cols-[10fr_7fr_7fr] gap-3">
                <div>
                  <label htmlFor="cadastro-pessoas-nome" className={labelCls}>Nome *</label>
                  <input id="cadastro-pessoas-nome"
                    required
                    value={docForm.nome}
                    onChange={e => setDocForm(f => ({ ...f, nome: e.target.value }))}
                    placeholder="Nome do documento"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label htmlFor="cadastro-pessoas-tipo-de-documento" className={labelCls}>Tipo de Documento</label>
                  <ComCadastroRapido tipo="tipos-documentos" nomeItem="tipo de documento" aoCriar={(i) => { setTiposDocumento((l) => comItemNovo(l, i)); setDocForm(f => ({ ...f, tipoDocumento: i.descricao })); }}>
                    <select id="cadastro-pessoas-tipo-de-documento"
                      value={docForm.tipoDocumento}
                      onChange={e => setDocForm(f => ({ ...f, tipoDocumento: e.target.value }))}
                      className={selectCls}
                    >
                      <option value="">— Selecionar —</option>
                      {tiposDocumento.map(t => <option key={t.id} value={t.descricao}>{t.descricao}</option>)}
                    </select>
                  </ComCadastroRapido>
                </div>
                <div>
                  <label htmlFor="cadastro-pessoas-data-do-registro" className={labelCls}>Data do Registro</label>
                  <DateInput id="cadastro-pessoas-data-do-registro"
                    className={inputCls + " w-full"}
                    value={docForm.dataRegistro}
                    onChange={e => setDocForm(f => ({ ...f, dataRegistro: e.target.value }))}
                  />
                </div>
                <div className="col-span-full">
                  <label className={labelCls}>Documento em Anexo</label>
                  <FileDropZone
                    file={docForm.arquivo}
                    onChange={f => setDocForm(p => ({ ...p, arquivo: f }))}
                  />
                </div>
              </div>
              <div className="flex justify-end mt-3">
                {pode.canEdit && <button type="submit" disabled={docSaving || !docForm.nome.trim()} className="flex items-center gap-2 px-4 py-2 bg-brand-600 hover:bg-brand-700 disabled:bg-brand-400 text-white rounded-xl text-sm font-medium transition">
                  {docSaving ? <Loader2 size={14} className="animate-spin" /> : editingDoc ? <Save size={14} /> : <Plus size={14} />}
                  {editingDoc ? 'Atualizar' : 'Gravar'}
                </button>}
              </div>
            </form>

            {/* Grid de documentos */}
            <div className="px-6 py-4">
              <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-3">Documentos cadastrados</p>
              {documentosModalLoading ? (
                <div className="flex justify-center py-6"><Loader2 className="animate-spin text-gray-400" size={28} /></div>
              ) : documentosModal.docs.length === 0 ? (
                <p className="text-sm text-gray-400 italic text-center py-4">Nenhum documento cadastrado.</p>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-gray-100 dark:border-gray-700">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 dark:bg-gray-700">
                      <tr>
                        {['Nome', 'Tipo', 'Arquivo', 'Data', 'Ações'].map(h => (
                          <th key={h} className="px-3 py-2 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider whitespace-nowrap">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                      {documentosModal.docs.map(doc => (
                        <tr key={doc.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/50">
                          <td className="px-3 py-2 text-gray-800 dark:text-white font-medium max-w-[150px] break-words">{doc.nome}</td>
                          <td className="px-3 py-2 text-gray-500 dark:text-gray-400 whitespace-nowrap">{doc.tipoDocumento || '—'}</td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            {doc.arquivoNome ? (
                              <button
                                onClick={() => downloadDocumento(documentosModal.pessoa.id, doc.id, doc.arquivoNome!)}
                                className="flex items-center gap-1 text-brand-600 hover:text-brand-700 text-xs"
                                title="Baixar arquivo"
                              >
                                <Download size={12} />
                                {doc.arquivoNome.length > 20 ? doc.arquivoNome.slice(0, 20) + '…' : doc.arquivoNome}
                              </button>
                            ) : (
                              <span className="text-gray-400 text-xs">—</span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-gray-400 whitespace-nowrap text-xs">
                            {doc.createdAt ? new Date(doc.createdAt).toLocaleDateString('pt-BR') : '—'}
                          </td>
                          <td className="px-3 py-2">
                            <div className="flex items-center gap-1">
                              {doc.arquivoNome && (
                                <button
                                  onClick={() => handleAbrirDocumento(doc.id)}
                                  className={iconBtnCls}
                                  title="Abrir documento"
                                >
                                  <Eye size={13} />
                                </button>
                              )}
                              <button
                                onClick={() => handleEditDoc(doc)}
                                className={iconBtnCls}
                                title="Editar documento"
                              >
                                <Pencil size={13} />
                              </button>
                              {pode.canEdit && <button
                                onClick={() => handleRemoveDocumento(doc.id)}
                                className={iconBtnCls}
                                title="Excluir documento"
                              >
                                <Trash2 size={13} />
                              </button>}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </Janela>
      )}

      {/* Modal Contatos */}
      {contatosModal.open && contatosModal.pessoa && (
        <Janela aoFechar={() => { setContatosModal({open: false, pessoa: null}); setEditingContato(null); setContatoForm(defaultContatoForm); }} className="fixed inset-0 bg-black/50 z-janela flex items-start justify-center pt-8 px-4 pb-4 overflow-y-auto">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-3xl flex flex-col gap-0">
            {/* Cabeçalho */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-gray-700">
              <h2 className="text-base font-semibold text-gray-800 dark:text-white flex items-center gap-2">
                <Phone size={17} className="text-brand-500" />
                Contatos — {contatosModal.pessoa.nome}
              </h2>
              <button aria-label="Fechar" onClick={() => { setContatosModal({open: false, pessoa: null}); setEditingContato(null); setContatoForm(defaultContatoForm); }} className="text-gray-400 hover:text-gray-600"><X size={18} /></button>
            </div>

            {/* Formulário */}
            <form onSubmit={handleSaveContato} className="px-6 pt-5 pb-4 border-b border-gray-100 dark:border-gray-700">
              <div className="flex items-center mb-3">
                <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                  {editingContato ? `Editando: ${editingContato.nome}` : 'Adicionar novo contato'}
                </p>
              </div>

              {/* Linha 1: Nome */}
              <div className="mb-3">
                <label htmlFor="cadastro-pessoas-nome-2" className={labelCls}>Nome *</label>
                <input id="cadastro-pessoas-nome-2"
                  required
                  value={contatoForm.nome}
                  onChange={e => setContatoForm(f => ({ ...f, nome: e.target.value }))}
                  placeholder="Nome do contato"
                  className={inputCls}
                />
              </div>

              {/* Linha 2: Tipo de Contato + Financeiro */}
              <div className="grid grid-cols-2 gap-3 mb-3">
                <div>
                  <label htmlFor="cadastro-pessoas-tipo-de-contato" className={labelCls}>Tipo de Contato</label>
                  <ComCadastroRapido tipo="tipos-contato" nomeItem="tipo de contato" aoCriar={(i) => { setTiposContato((l) => comItemNovo(l, i)); setContatoForm(f => ({ ...f, tipoContato: i.descricao })); }}>
                    <select id="cadastro-pessoas-tipo-de-contato"
                      value={contatoForm.tipoContato}
                      onChange={e => setContatoForm(f => ({ ...f, tipoContato: e.target.value }))}
                      className={inputCls}
                    >
                      <option value="">— Selecionar —</option>
                      {tiposContato.map(t => <option key={t.id} value={t.descricao}>{t.descricao}</option>)}
                    </select>
                  </ComCadastroRapido>
                </div>
                <div>
                  <label htmlFor="cadastro-pessoas-financeiro" className={labelCls}>Financeiro</label>
                  <div className="flex items-center h-[38px] px-3 border border-gray-200 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-700">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input id="cadastro-pessoas-financeiro" type="checkbox" checked={contatoForm.financeiroNfe} onChange={e => setContatoForm(f => ({ ...f, financeiroNfe: e.target.checked, financeiro: e.target.checked }))} className="w-4 h-4 text-brand-600 rounded" />
                      <span className="text-sm text-gray-700 dark:text-gray-300">Financeiro (NFe)</span>
                    </label>
                  </div>
                </div>
              </div>

              {/* Linha 3: CEP + Endereço + UF */}
              <div className="grid grid-cols-8 gap-3 mb-3">
                <div className="col-span-2">
                  <label htmlFor="cadastro-pessoas-cep" className={labelCls}>CEP {cepContatoLoading && <span className="text-brand-500 normal-case text-3xs">buscando...</span>}</label>
                  <input id="cadastro-pessoas-cep"
                    value={contatoForm.cep}
                    onChange={e => setContatoForm(f => ({ ...f, cep: maskCep(e.target.value) }))}
                    onBlur={e => buscarCepContato(e.target.value)}
                    placeholder="00000-000"
                    className={inputCls}
                  />
                </div>
                <div className="col-span-5">
                  <label htmlFor="cadastro-pessoas-endereco" className={labelCls}>Endereço</label>
                  <input id="cadastro-pessoas-endereco"
                    value={contatoForm.endereco}
                    onChange={e => setContatoForm(f => ({ ...f, endereco: e.target.value }))}
                    placeholder="Rua, Avenida..."
                    className={inputCls}
                  />
                </div>
                <div className="col-span-1">
                  <label htmlFor="cadastro-pessoas-uf-2" className={labelCls}>UF</label>
                  <select id="cadastro-pessoas-uf-2"
                    value={contatoForm.uf}
                    onChange={e => setContatoForm(f => ({ ...f, uf: e.target.value }))}
                    className={inputCls}
                  >
                    <option value="">UF</option>
                    {UF_ESTADOS.map(uf => <option key={uf} value={uf}>{uf}</option>)}
                  </select>
                </div>
              </div>

              {/* Linha 4: Cidade + Complemento + Bairro */}
              <div className="grid grid-cols-3 gap-3 mb-3">
                <div>
                  <label htmlFor="cadastro-pessoas-cidade" className={labelCls}>Cidade</label>
                  <input id="cadastro-pessoas-cidade"
                    value={contatoForm.cidade}
                    onChange={e => setContatoForm(f => ({ ...f, cidade: e.target.value }))}
                    placeholder="Cidade"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label htmlFor="cadastro-pessoas-complemento" className={labelCls}>Complemento</label>
                  <input id="cadastro-pessoas-complemento"
                    value={contatoForm.complemento}
                    onChange={e => setContatoForm(f => ({ ...f, complemento: e.target.value }))}
                    placeholder="Apto, Sala..."
                    className={inputCls}
                  />
                </div>
                <div>
                  <label htmlFor="cadastro-pessoas-bairro" className={labelCls}>Bairro</label>
                  <input id="cadastro-pessoas-bairro"
                    value={contatoForm.bairro}
                    onChange={e => setContatoForm(f => ({ ...f, bairro: e.target.value }))}
                    placeholder="Bairro"
                    className={inputCls}
                  />
                </div>
              </div>

              {/* Contato */}
              <div className="grid grid-cols-8 gap-3 mb-3">
                <div className="col-span-4">
                  <label htmlFor="cadastro-pessoas-e-mail" className={labelCls}>E-mail</label>
                  <input id="cadastro-pessoas-e-mail"
                    type="email"
                    value={contatoForm.email}
                    onChange={e => setContatoForm(f => ({ ...f, email: e.target.value }))}
                    placeholder="email@exemplo.com"
                    className={inputCls}
                  />
                </div>
                <div className="col-span-2">
                  <label htmlFor="cadastro-pessoas-telefone" className={labelCls}>Telefone</label>
                  <input id="cadastro-pessoas-telefone"
                    value={contatoForm.telefone}
                    onChange={e => setContatoForm(f => ({ ...f, telefone: maskPhone(e.target.value) }))}
                    placeholder="(00) 0000-0000"
                    className={inputCls}
                  />
                </div>
                <div className="col-span-2">
                  <label htmlFor="cadastro-pessoas-celular" className={labelCls}>Celular</label>
                  <input id="cadastro-pessoas-celular"
                    value={contatoForm.celular}
                    onChange={e => setContatoForm(f => ({ ...f, celular: maskPhone(e.target.value) }))}
                    placeholder="(00) 00000-0000"
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2">
                {editingContato && (
                  <button type="button" onClick={() => { setEditingContato(null); setContatoForm(defaultContatoForm); }} className="flex items-center gap-1 px-4 py-2 text-sm text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 border border-gray-200 dark:border-gray-600 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700 transition font-medium">
                    <X size={14} /> Cancelar edição
                  </button>
                )}
                {pode.canEdit && <button type="submit" disabled={contatoSaving || !contatoForm.nome.trim()} className="flex items-center gap-2 px-4 py-2 bg-brand-600 hover:bg-brand-700 disabled:bg-brand-400 text-white rounded-xl text-sm font-medium transition">
                  {contatoSaving ? <Loader2 size={14} className="animate-spin" /> : editingContato ? <Save size={14} /> : <Plus size={14} />}
                  {editingContato ? 'Atualizar' : 'Gravar'}
                </button>}
              </div>
            </form>

            {/* Grid de contatos */}
            <div className="px-6 py-4">
              <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-3">Contatos cadastrados</p>
              {contatosLoading ? (
                <div className="flex justify-center py-6"><Loader2 className="animate-spin text-gray-400" size={28} /></div>
              ) : contatos.length === 0 ? (
                <p className="text-sm text-gray-400 italic text-center py-4">Nenhum contato cadastrado.</p>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-gray-100 dark:border-gray-700">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 dark:bg-gray-700">
                      <tr>
                        {['Nome', 'Tipo', 'Financeiro', 'E-mail', 'Telefone', 'Ações'].map(h => (
                          <th key={h} className="px-3 py-2 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider whitespace-nowrap">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                      {contatos.map(c => (
                        <tr key={c.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/50">
                          <td className="px-3 py-2 text-gray-800 dark:text-white font-medium max-w-[150px] break-words">{c.nome}</td>
                          <td className="px-3 py-2 text-gray-500 dark:text-gray-400 whitespace-nowrap">{c.tipoContato || '—'}</td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            {c.financeiro
                              ? <span className="text-xs font-semibold text-green-600">Sim</span>
                              : <span className="text-xs text-gray-400">Não</span>}
                          </td>
                          <td className="px-3 py-2 text-gray-500 dark:text-gray-400 max-w-[160px] break-all">{c.email || '—'}</td>
                          <td className="px-3 py-2 text-gray-500 dark:text-gray-400 whitespace-nowrap">{c.telefone || c.celular || '—'}</td>
                          <td className="px-3 py-2">
                            <div className="flex items-center gap-1">
                              <button
                                onClick={() => handleEditContato(c)}
                                className={iconBtnCls}
                                title="Editar contato"
                              >
                                <Pencil size={13} />
                              </button>
                              {pode.canEdit && <button
                                onClick={() => handleRemoveContato(c.id)}
                                className={iconBtnCls}
                                title="Excluir contato"
                              >
                                <Trash2 size={13} />
                              </button>}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </Janela>
      )}

      {/* Modal Membro de Grupos */}
      {gruposModal && (
        <Janela aoFechar={() => setGruposModal(null)} className="fixed inset-0 bg-black/50 z-janela flex items-center justify-center px-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-md p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-gray-800 dark:text-white">
                Grupos — {gruposModal.pessoa.nome}
              </h2>
              <button aria-label="Fechar" onClick={() => setGruposModal(null)} className="text-gray-400 hover:text-gray-600"><X size={18} /></button>
            </div>
            {gruposModalLoading ? (
              <div className="flex justify-center py-6"><Loader2 className="animate-spin text-gray-400" size={28} /></div>
            ) : (
              <>
                <div>
                  <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-2">Grupos vinculados</p>
                  {gruposModal.grupos.length === 0 ? (
                    <p className="text-sm text-gray-400 italic">Nenhum grupo vinculado.</p>
                  ) : (
                    <ul className="space-y-1">
                      {gruposModal.grupos.map(g => (
                        <li key={g.id} className="flex items-center justify-between bg-gray-50 dark:bg-gray-700 px-3 py-2 rounded-lg text-sm">
                          <span className="text-gray-700 dark:text-gray-200">{g.descricao}</span>
                          <button onClick={() => handleRemoveGrupo(g.id)} className="text-gray-400 hover:text-brand-600 transition" title="Remover">
                            <X size={14} />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                {gruposClientesList.filter(g => !gruposModal.grupos.some(v => v.id === g.id)).length > 0 && (
                  <div>
                    <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-2">Adicionar a grupo</p>
                    <div className="flex flex-col gap-1">
                      {gruposClientesList.filter(g => !gruposModal.grupos.some(v => v.id === g.id)).map(g => (
                        pode.canEdit && <button key={g.id} onClick={() => handleAddGrupo(g.id)} className="flex items-center gap-2 text-left px-3 py-2 rounded-lg text-sm text-gray-600 dark:text-gray-300 hover:bg-brand-50 dark:hover:bg-brand-900/20 hover:text-brand-600 transition">
                          <Plus size={13} />
                          {g.descricao}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </Janela>
      )}

      {/* Modal */}
      {modalOpen && (
        <Janela aoFechar={closeModal} className="fixed inset-0 bg-black/50 z-janela flex items-start justify-center pt-8 px-4 pb-4 overflow-y-auto">
          <div className="bg-white dark:bg-gray-800 rounded-2xl w-full max-w-3xl shadow-xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-gray-700">
              <h2 className="text-lg font-semibold text-gray-800 dark:text-white">
                {editing ? "Editar Pessoa" : "Nova Pessoa"}
              </h2>
              <button aria-label="Fechar" onClick={closeModal} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"><X size={20} /></button>
            </div>

            {/* Loading */}
            {editLoading && (
              <EsqueletoFormulario campos={8} />
            )}

            {/* Tabs + Form */}
            {!editLoading && (<><div className="flex items-center px-6 pt-3 gap-2 border-b border-gray-100 dark:border-gray-700">
              <button
                type="button"
                onClick={() => setActiveTab("pf")}
                className={`px-4 py-2 text-sm font-medium rounded-t-lg transition ${activeTab === "pf" ? "bg-brand-600 text-white" : "text-gray-500 dark:text-gray-400 hover:text-gray-700"}`}
              >
                Pessoa Física
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("pj")}
                className={`px-4 py-2 text-sm font-medium rounded-t-lg transition ${activeTab === "pj" ? "bg-brand-600 text-white" : "text-gray-500 dark:text-gray-400 hover:text-gray-700"}`}
              >
                Pessoa Jurídica
              </button>
            </div>

            <form onSubmit={handleSave} noValidate className="p-6 space-y-5">
              {formError && (
                <div className="bg-red-50 dark:bg-red-900/20 text-red-600 text-sm rounded-xl p-3">{formError}</div>
              )}

              {/* Tipo — sempre visível em ambas as abas */}
              <div>
                <label className="block text-rotulo font-medium text-gray-600 dark:text-gray-300 mb-2">Tipo</label>
                <div className="flex flex-wrap gap-4">
                  {([
                    ["Cliente", "tipoCliente"],
                    ["Fornecedor", "tipoFornecedor"],
                    ["Vendedor", "tipoVendedor"],
                    ["Auxiliar", "tipoAuxiliar"],
                    ...(activeTab === "pf" ? [["Funcionário", "tipoFuncionario"]] : []),
                    ...(hasJuridico ? [["Parte Adversa", "tipoParteAdversa"]] : []),
                  ] as [string, keyof PfForm][]).map(([label, field]) => (
                    <label key={field} className="flex items-center gap-1.5 cursor-pointer">
                      <input type="checkbox" checked={!!pf[field]} onChange={(e) => setPf((p) => ({ ...p, [field]: e.target.checked }))} className="w-4 h-4 text-brand-600 rounded" />
                      <span className="text-xs text-gray-700 dark:text-gray-300">{label}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* ─── PESSOA FÍSICA ─── */}
              {activeTab === "pf" && (
                <div className="space-y-4">
                  {/* Linha 1: CPF | Classificação | [→] Receber NF | Retenção ISS */}
                  <div className="flex flex-wrap items-end gap-3">
                    <div className="w-32">
                      <label htmlFor="cadastro-pessoas-cpf" className={labelCls}>CPF</label>
                      <input id="cadastro-pessoas-cpf"
                        value={pf.cpf}
                        onChange={(e) => { setCpfError(""); setPf((p) => ({ ...p, cpf: maskCpf(e.target.value) })); }}
                        onBlur={() => { if (pf.cpf.replace(/\D/g,"").length === 11 && !validarCpf(pf.cpf)) setCpfError("CPF inválido"); else void checarDocumentoRepetido(pf.cpf, setCpfError); }}
                        placeholder="000.000.000-00"
                        data-campo="cpf"
                        aria-invalid={cpfError ? true : undefined}
                        aria-describedby={cpfError ? "erro-campo-cpf" : undefined}
                        className={cn(inputCls, cpfError && campoComErroCls)}
                      />
                      <MensagemCampo id="erro-campo-cpf" mensagem={cpfError} />
                    </div>
                    <div className="w-52">
                      <label htmlFor="cadastro-pessoas-classificacao" className={labelCls}>Classificação</label>
                      <ComCadastroRapido tipo="classificacoes-clientes" nomeItem="classificação de cliente" aoCriar={(i) => { setClassificacoes((l) => comItemNovo(l, i)); setPf((p) => ({ ...p, classificacao: i.descricao })); }}>
                        <select id="cadastro-pessoas-classificacao" value={pf.classificacao} onChange={(e) => setPf((p) => ({ ...p, classificacao: e.target.value }))} className={selectCls}>
                          <option value="">— Selecione —</option>
                          {classificacoes.map(c => <option key={c.id} value={c.descricao}>{c.descricao}</option>)}
                        </select>
                      </ComCadastroRapido>
                    </div>
                    <div className="ml-auto flex items-center gap-4 pb-1">
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input type="checkbox" checked={pf.receberEmailNf} onChange={(e) => setPf((p) => ({ ...p, receberEmailNf: e.target.checked }))} className="w-3.5 h-3.5 text-brand-600 rounded" />
                        <span className="text-xs text-gray-600 dark:text-gray-400">Receber e-Mail da NF</span>
                      </label>
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input type="checkbox" checked={pf.domicilioExterior} onChange={(e) => setPf((p) => ({ ...p, domicilioExterior: e.target.checked }))} className="w-3.5 h-3.5 text-brand-600 rounded" />
                        <span className="text-xs text-gray-600 dark:text-gray-400">Domicílio no exterior</span>
                      </label>
                      <span className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">Ret. ISS</span>
                      {[["false", "Não"], ["true", "Sim"]].map(([v, l]) => (
                        <label key={v} className="flex items-center gap-1 cursor-pointer">
                          <input type="radio" name="retencaoIssPf" checked={String(pf.retencaoIss) === v} onChange={() => setPf((p) => ({ ...p, retencaoIss: v === "true" }))} className="w-3 h-3 text-brand-600" />
                          <span className="text-xs text-gray-700 dark:text-gray-300">{l}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  {/* Linha 2: Nome | Tratamento | Pasta Arq.Físico */}
                  <div className="flex flex-wrap gap-3">
                    <div className="flex-1">
                      <label htmlFor="cadastro-pessoas-nome-3" className={labelCls}>Nome *</label>
                      <input id="cadastro-pessoas-nome-3" required value={pf.nome} onChange={(e) => setPf((p) => ({ ...p, nome: e.target.value }))} placeholder="Nome completo" {...campos.props("nome")} className={campos.cls("nome", inputCls)} />
                      <MensagemCampo campos={campos} nome="nome" />
                    </div>
                    <div className="w-36">
                      <label htmlFor="cadastro-pessoas-tratamento" className={labelCls}>Tratamento</label>
                      <input id="cadastro-pessoas-tratamento" value={pf.tratamento} onChange={(e) => setPf((p) => ({ ...p, tratamento: e.target.value }))} placeholder="Sr., Sra." className={inputCls} />
                    </div>
                    <div className="w-32">
                      <label htmlFor="cadastro-pessoas-pasta-arq-fisico" className={labelCls}>Pasta Arq. Físico</label>
                      <input id="cadastro-pessoas-pasta-arq-fisico" value={pf.pastaArqFisico} onChange={(e) => setPf((p) => ({ ...p, pastaArqFisico: e.target.value }))} className={inputCls} />
                    </div>
                  </div>

                  {/* Linha 3: CEP | Endereço | Nº | Cod. Município */}
                  <div className="flex flex-wrap gap-3">
                    <div className="w-28">
                      <label htmlFor="cadastro-pessoas-cep-2" className={labelCls}>CEP {cepLoadingPf && <span className="text-brand-500 font-normal normal-case">buscando...</span>}</label>
                      <input id="cadastro-pessoas-cep-2"
                        value={pf.cep}
                        onChange={(e) => setPf((p) => ({ ...p, cep: e.target.value }))}
                        onBlur={() => buscarCep(pf.cep, setCepLoadingPf, (d) => setPf((p) => ({ ...p, endereco: d.logradouro, bairro: d.bairro, cidade: d.localidade, uf: d.uf, codMunicipio: d.ibge })))}
                        placeholder="00000-000"
                        className={inputCls}
                      />
                    </div>
                    <div className="flex-1">
                      <label htmlFor="cadastro-pessoas-endereco-2" className={labelCls}>Endereço</label>
                      <input id="cadastro-pessoas-endereco-2" value={pf.endereco} onChange={(e) => setPf((p) => ({ ...p, endereco: e.target.value }))} placeholder="Rua, Av., etc." className={inputCls} />
                    </div>
                    <div className="w-20">
                      <label htmlFor="cadastro-pessoas-n" className={labelCls}>Nº</label>
                      <input id="cadastro-pessoas-n" value={pf.numero} onChange={(e) => setPf((p) => ({ ...p, numero: e.target.value }))} className={inputCls} />
                    </div>
                    <div className="w-32">
                      <label htmlFor="cadastro-pessoas-cod-municipio" className={labelCls}>Cod. Município</label>
                      <input id="cadastro-pessoas-cod-municipio" value={pf.codMunicipio} onChange={(e) => setPf((p) => ({ ...p, codMunicipio: e.target.value }))} className={inputCls} />
                    </div>
                  </div>

                  {/* Linha 4: Complemento (maior) | Bairro */}
                  <div className="flex gap-3">
                    <div className="w-[378px]">
                      <label htmlFor="cadastro-pessoas-complemento-2" className={labelCls}>Complemento</label>
                      <input id="cadastro-pessoas-complemento-2" value={pf.complemento} onChange={(e) => setPf((p) => ({ ...p, complemento: e.target.value }))} className={inputCls} />
                    </div>
                    <div className="w-[250px]">
                      <label htmlFor="cadastro-pessoas-bairro-2" className={labelCls}>Bairro</label>
                      <input id="cadastro-pessoas-bairro-2" value={pf.bairro} onChange={(e) => setPf((p) => ({ ...p, bairro: e.target.value }))} className={inputCls} />
                    </div>
                  </div>

                  {/* Linha 5: Cidade | UF (pequeno) | Sexo */}
                  <div className="flex flex-wrap gap-3">
                    <div className="w-[208px]">
                      <label htmlFor="cadastro-pessoas-cidade-2" className={labelCls}>Cidade</label>
                      <input id="cadastro-pessoas-cidade-2" value={pf.cidade} onChange={(e) => setPf((p) => ({ ...p, cidade: e.target.value }))} className={inputCls} />
                    </div>
                    <div className="w-20">
                      <label htmlFor="cadastro-pessoas-uf-3" className={labelCls}>UF</label>
                      <select id="cadastro-pessoas-uf-3" value={pf.uf} onChange={(e) => setPf((p) => ({ ...p, uf: e.target.value }))} className={selectCls}>
                        <option value="">—</option>
                        {UF_ESTADOS.map((u) => <option key={u} value={u}>{u}</option>)}
                      </select>
                    </div>
                    <div className="w-36 ml-4">
                      <label className={labelCls}>Sexo</label>
                      <div className="flex gap-4 mt-1.5">
                        {[["M", "Masc."], ["F", "Fem."]].map(([v, l]) => (
                          <label key={v} className="flex items-center gap-1.5 cursor-pointer">
                            <input type="radio" name="sexoPf" value={v} checked={pf.sexo === v} onChange={() => setPf((p) => ({ ...p, sexo: v }))} className="w-3.5 h-3.5 text-brand-600" />
                            <span className="text-xs text-gray-700 dark:text-gray-300">{l}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Linha 6: eMail | Estado Civil | Vendedor/Parceiro */}
                  <div className="flex flex-wrap gap-3">
                    <div className="w-[328px]">
                      <label htmlFor="cadastro-pessoas-email" className={labelCls}>eMail</label>
                      <input id="cadastro-pessoas-email" type="email" value={pf.email} onChange={(e) => setPf((p) => ({ ...p, email: e.target.value }))} placeholder="email@dominio.com" {...campos.props("email")} className={campos.cls("email", inputCls)} />
                      <MensagemCampo campos={campos} nome="email" />
                    </div>
                    <div className="w-40">
                      <label htmlFor="cadastro-pessoas-estado-civil" className={labelCls}>Estado Civil</label>
                      <select id="cadastro-pessoas-estado-civil" value={pf.estadoCivil} onChange={(e) => setPf((p) => ({ ...p, estadoCivil: e.target.value }))} className={selectCls}>
                        <option value="">— Selecione —</option>
                        {["Solteiro(a)", "Casado(a)", "Separado(a)", "Desquitado(a)", "Divorciado(a)", "Viúvo(a)"].map((e) => (
                          <option key={e} value={e}>{e}</option>
                        ))}
                      </select>
                    </div>
                    <div className="w-[154px]">
                      <label htmlFor="cadastro-pessoas-vendedor-parceiro" className={labelCls}>Vendedor/Parceiro</label>
                      <select id="cadastro-pessoas-vendedor-parceiro" value={pf.vendedorParceiro} onChange={(e) => setPf((p) => ({ ...p, vendedorParceiro: e.target.value }))} className={selectCls}>
                        <option value="">— Selecione —</option>
                        {vendedores.map(v => (
                          <option key={v.id} value={String(v.id)}>{v.nome}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Linha 7: Telefone | Celular | Data de Nascimento (menor) */}
                  <div className="flex flex-wrap gap-3">
                    <div className="w-32">
                      <label htmlFor="cadastro-pessoas-telefone-2" className={labelCls}>Telefone</label>
                      <input id="cadastro-pessoas-telefone-2" value={pf.telefone} onChange={(e) => setPf((p) => ({ ...p, telefone: maskPhone(e.target.value) }))} placeholder="(61) 3333-3333" className={inputCls} />
                    </div>
                    <div className="w-32">
                      <label htmlFor="cadastro-pessoas-celular-2" className={labelCls}>Celular</label>
                      <input id="cadastro-pessoas-celular-2" value={pf.celular} onChange={(e) => setPf((p) => ({ ...p, celular: maskPhone(e.target.value) }))} placeholder="(61) 99999-9999" className={inputCls} />
                    </div>
                    <div className="w-36">
                      <label htmlFor="cadastro-pessoas-data-de-nascimento" className={labelCls}>Data de Nascimento</label>
                      <DateInput id="cadastro-pessoas-data-de-nascimento" value={pf.dataNascimento} onChange={(e) => setPf((p) => ({ ...p, dataNascimento: e.target.value }))} className={inputCls} />
                    </div>
                  </div>

                  {/* Linha 8: RG | Órgão | CTPS | NIT */}
                  <div className="flex flex-wrap gap-3">
                    <div className="w-40">
                      <label htmlFor="cadastro-pessoas-rg" className={labelCls}>RG</label>
                      <input id="cadastro-pessoas-rg" value={pf.rg} onChange={(e) => setPf((p) => ({ ...p, rg: e.target.value }))} className={inputCls} />
                    </div>
                    <div className="w-32">
                      <label htmlFor="cadastro-pessoas-orgao" className={labelCls}>Órgão</label>
                      <input id="cadastro-pessoas-orgao" value={pf.orgaoRg} onChange={(e) => setPf((p) => ({ ...p, orgaoRg: e.target.value }))} placeholder="SSP/DF" className={inputCls} />
                    </div>
                    <div className="w-32">
                      <label htmlFor="cadastro-pessoas-ctps" className={labelCls}>CTPS</label>
                      <input id="cadastro-pessoas-ctps" value={pf.ctps} onChange={(e) => setPf((p) => ({ ...p, ctps: e.target.value }))} className={inputCls} />
                    </div>
                    <div className="w-32">
                      <label htmlFor="cadastro-pessoas-nit" className={labelCls}>NIT</label>
                      <input id="cadastro-pessoas-nit" value={pf.nit} onChange={(e) => setPf((p) => ({ ...p, nit: e.target.value }))} className={inputCls} />
                    </div>
                  </div>

                  {/* Linha 9: Profissão | Naturalidade | Nacionalidade */}
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label htmlFor="cadastro-pessoas-profissao" className={labelCls}>Profissão</label>
                      <ComCadastroRapido tipo="profissoes" nomeItem="profissão" aoCriar={(i) => { setProfissoes((l) => comItemNovo(l, i)); setPf((p) => ({ ...p, profissao: i.descricao })); }}>
                        <select id="cadastro-pessoas-profissao" value={pf.profissao} onChange={(e) => setPf((p) => ({ ...p, profissao: e.target.value }))} className={selectCls}>
                          <option value="">— Selecione —</option>
                          {profissoes.map(p => <option key={p.id} value={p.descricao}>{p.descricao}</option>)}
                        </select>
                      </ComCadastroRapido>
                    </div>
                    <div>
                      <label htmlFor="cadastro-pessoas-naturalidade" className={labelCls}>Naturalidade</label>
                      <input id="cadastro-pessoas-naturalidade" value={pf.naturalidade} onChange={(e) => setPf((p) => ({ ...p, naturalidade: e.target.value }))} className={inputCls} />
                    </div>
                    <div>
                      <label htmlFor="cadastro-pessoas-nacionalidade" className={labelCls}>Nacionalidade</label>
                      <input id="cadastro-pessoas-nacionalidade" value={pf.nacionalidade} onChange={(e) => setPf((p) => ({ ...p, nacionalidade: e.target.value }))} placeholder="Brasileiro(a)" className={inputCls} />
                    </div>
                  </div>

                  {/* Linha 10: Cônjuge | Nasc. Cônjuge */}
                  <div className="flex flex-wrap gap-3">
                    <div className="w-[420px]">
                      <label htmlFor="cadastro-pessoas-conjuge" className={labelCls}>Cônjuge</label>
                      <input id="cadastro-pessoas-conjuge" value={pf.conjuge} onChange={(e) => setPf((p) => ({ ...p, conjuge: e.target.value }))} className={inputCls} />
                    </div>
                    <div className="w-36">
                      <label htmlFor="cadastro-pessoas-nasc-conjuge" className={labelCls}>Nasc. Cônjuge</label>
                      <DateInput id="cadastro-pessoas-nasc-conjuge" value={pf.nascimentoConjuge} onChange={(e) => setPf((p) => ({ ...p, nascimentoConjuge: e.target.value }))} className={inputCls} />
                    </div>
                  </div>

                  {/* Linha 11: Nome da Mãe | Nome do Pai */}
                  <div className="flex gap-3">
                    <div className="flex-1">
                      <label htmlFor="cadastro-pessoas-nome-da-mae" className={labelCls}>Nome da Mãe</label>
                      <input id="cadastro-pessoas-nome-da-mae" value={pf.nomeMae} onChange={(e) => setPf((p) => ({ ...p, nomeMae: e.target.value }))} className={inputCls} />
                    </div>
                    <div className="flex-1">
                      <label htmlFor="cadastro-pessoas-nome-do-pai" className={labelCls}>Nome do Pai</label>
                      <input id="cadastro-pessoas-nome-do-pai" value={pf.nomePai} onChange={(e) => setPf((p) => ({ ...p, nomePai: e.target.value }))} className={inputCls} />
                    </div>
                  </div>

                  {/* Linha 12: Ramo Atividade | Tabela Honorários | Valor-hora | Matrícula */}
                  <div className="flex flex-wrap gap-3">
                    <div className="flex-1">
                      <label htmlFor="cadastro-pessoas-ramo-da-atividade" className={labelCls}>Ramo da Atividade</label>
                      <ComCadastroRapido tipo="ramos-atividade" nomeItem="ramo da atividade" aoCriar={(i) => { setRamosAtividade((l) => comItemNovo(l, i)); setPf((p) => ({ ...p, ramoAtividade: i.descricao })); }}>
                        <select id="cadastro-pessoas-ramo-da-atividade" value={pf.ramoAtividade} onChange={(e) => setPf((p) => ({ ...p, ramoAtividade: e.target.value }))} className={selectCls}>
                          <option value="">— Selecione —</option>
                          {ramosAtividade.map(r => <option key={r.id} value={r.descricao}>{r.descricao}</option>)}
                        </select>
                      </ComCadastroRapido>
                    </div>
                    {(user?.isMasterTenant || user?.modules?.includes('juridico')) && (
                    <div className="flex-1">
                      <label htmlFor="cadastro-pessoas-tabela-de-honorarios" className={labelCls}>Tabela de Honorários</label>
                      <ComCadastroRapido tipo="tabela-honorarios" nomeItem="tabela de honorários" aoCriar={(i) => { setTabelasHonorarios((l) => comItemNovo(l, i)); setPf((p) => ({ ...p, tabelaHonorarios: i.descricao })); }}>
                        <select id="cadastro-pessoas-tabela-de-honorarios" value={pf.tabelaHonorarios} onChange={(e) => setPf((p) => ({ ...p, tabelaHonorarios: e.target.value }))} className={selectCls}>
                          <option value="">— Selecione —</option>
                          {tabelasHonorarios.map(t => <option key={t.id} value={t.descricao}>{t.descricao}</option>)}
                        </select>
                      </ComCadastroRapido>
                    </div>
                    )}
                    <div className="w-32">
                      <label htmlFor="cadastro-pessoas-valor-hora" className={labelCls}>Valor-hora</label>
                      <input id="cadastro-pessoas-valor-hora" value={pf.valorHora} onChange={(e) => setPf((p) => ({ ...p, valorHora: e.target.value }))} placeholder="R$ 0,00" className={inputCls} />
                    </div>
                    <div className="w-32">
                      <label htmlFor="cadastro-pessoas-indice" className={labelCls}>Índice</label>
                      <select id="cadastro-pessoas-indice" value={pf.indiceCorrecao} onChange={(e) => setPf((p) => ({ ...p, indiceCorrecao: e.target.value }))} className={selectCls}>
                        <option value="">— Selecione —</option>
                        {indicesCorrecao.map(i => <option key={i} value={i}>{i}</option>)}
                      </select>
                    </div>
                    <div className="w-36">
                      <label htmlFor="cadastro-pessoas-matricula" className={labelCls}>Matrícula</label>
                      <input id="cadastro-pessoas-matricula" value={pf.matricula} onChange={(e) => setPf((p) => ({ ...p, matricula: e.target.value }))} className={inputCls} />
                    </div>
                  </div>

                  {/* Observações */}
                  <div>
                    <label htmlFor="cadastro-pessoas-observacoes" className={labelCls}>Observações</label>
                    <textarea id="cadastro-pessoas-observacoes" value={pf.observacoes} onChange={(e) => setPf((p) => ({ ...p, observacoes: e.target.value }))} placeholder="Observações gerais..." className={textareaCls} />
                  </div>
                </div>
              )}

              {/* ─── PESSOA JURÍDICA ─── */}
              {activeTab === "pj" && (
                <div className="space-y-4">
                  {/* Linha 1: CNPJ | [→] Receber NF | Ret.ISS */}
                  <div className="flex flex-wrap items-end gap-3">
                    <div className="w-52">
                      <label htmlFor="cadastro-pessoas-cnpj" className={labelCls}>CNPJ</label>
                      <input id="cadastro-pessoas-cnpj"
                        value={pj.cnpj}
                        onChange={(e) => { setCnpjError(""); setPj((p) => ({ ...p, cnpj: maskCnpj(e.target.value) })); }}
                        onBlur={() => { if (pj.cnpj.replace(/\D/g,"").length === 14 && !validarCnpj(pj.cnpj)) setCnpjError("CNPJ inválido"); else void checarDocumentoRepetido(pj.cnpj, setCnpjError); }}
                        placeholder="00.000.000/0000-00"
                        data-campo="cnpj"
                        aria-invalid={cnpjError ? true : undefined}
                        aria-describedby={cnpjError ? "erro-campo-cnpj" : undefined}
                        className={cn(inputCls, cnpjError && campoComErroCls)}
                      />
                      <MensagemCampo id="erro-campo-cnpj" mensagem={cnpjError} />
                    </div>
                    <div className="ml-auto flex items-center gap-4 pb-1">
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input type="checkbox" checked={pj.receberEmailNf} onChange={(e) => setPj((p) => ({ ...p, receberEmailNf: e.target.checked }))} className="w-3.5 h-3.5 text-brand-600 rounded" />
                        <span className="text-xs text-gray-600 dark:text-gray-400">Receber e-Mail da NF</span>
                      </label>
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input type="checkbox" checked={pj.domicilioExterior} onChange={(e) => setPj((p) => ({ ...p, domicilioExterior: e.target.checked }))} className="w-3.5 h-3.5 text-brand-600 rounded" />
                        <span className="text-xs text-gray-600 dark:text-gray-400">Domicílio no exterior</span>
                      </label>
                      <span className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">Ret. ISS</span>
                      {[["false", "Não"], ["true", "Sim"]].map(([v, l]) => (
                        <label key={v} className="flex items-center gap-1 cursor-pointer">
                          <input type="radio" name="retencaoIssPj" checked={String(pj.retencaoIss) === v} onChange={() => setPj((p) => ({ ...p, retencaoIss: v === "true" }))} className="w-3 h-3 text-brand-600" />
                          <span className="text-xs text-gray-700 dark:text-gray-300">{l}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  {/* Linha 1a: Inscrição Estadual | Inscrição Municipal */}
                  <div className="flex flex-wrap gap-3">
                    <div className="flex-1">
                      <label htmlFor="cadastro-pessoas-inscricao-estadual" className={labelCls}>Inscrição Estadual</label>
                      <input id="cadastro-pessoas-inscricao-estadual" value={pj.inscricaoEstadual} onChange={(e) => setPj((p) => ({ ...p, inscricaoEstadual: e.target.value }))} className={inputCls} />
                    </div>
                    <div className="flex-1">
                      <label htmlFor="cadastro-pessoas-inscricao-municipal" className={labelCls}>Inscrição Municipal</label>
                      <input id="cadastro-pessoas-inscricao-municipal" value={pj.inscricaoMunicipal} onChange={(e) => setPj((p) => ({ ...p, inscricaoMunicipal: e.target.value }))} className={inputCls} />
                    </div>
                  </div>

                  {/* Linha 1b: Contribuinte | Classificação | Pasta Arq. Físico */}
                  <div className="flex flex-wrap gap-3">
                    <div className="w-64">
                      <label htmlFor="cadastro-pessoas-contribuinte" className={labelCls}>Contribuinte</label>
                      <select id="cadastro-pessoas-contribuinte" value={pj.contribuinte} onChange={(e) => setPj((p) => ({ ...p, contribuinte: e.target.value }))} className={selectCls}>
                        <option value="">— Selecione —</option>
                        <option value="1">1 - Contribuinte do ICMS</option>
                        <option value="2">2 - Contribuinte INSENTO</option>
                        <option value="3">3 - NÃO Contribuinte</option>
                      </select>
                    </div>
                    <div className="w-40">
                      <label htmlFor="cadastro-pessoas-classificacao-2" className={labelCls}>Classificação</label>
                      <ComCadastroRapido tipo="classificacoes-clientes" nomeItem="classificação de cliente" aoCriar={(i) => { setClassificacoes((l) => comItemNovo(l, i)); setPj((p) => ({ ...p, classificacao: i.descricao })); }}>
                        <select id="cadastro-pessoas-classificacao-2" value={pj.classificacao} onChange={(e) => setPj((p) => ({ ...p, classificacao: e.target.value }))} className={selectCls}>
                          <option value="">— Selecione —</option>
                          {classificacoes.map(c => <option key={c.id} value={c.descricao}>{c.descricao}</option>)}
                        </select>
                      </ComCadastroRapido>
                    </div>
                    <div className="w-32">
                      <label htmlFor="cadastro-pessoas-pasta-arq-fisico-2" className={labelCls}>Pasta Arq. Físico</label>
                      <input id="cadastro-pessoas-pasta-arq-fisico-2" value={pj.pastaArqFisico} onChange={(e) => setPj((p) => ({ ...p, pastaArqFisico: e.target.value }))} className={inputCls} />
                    </div>
                  </div>

                  {/* Linha 2: Razão Social | Fantasia */}
                  <div className="flex flex-wrap gap-3">
                    <div className="flex-[2]">
                      <label htmlFor="cadastro-pessoas-razao-social" className={labelCls}>Razão Social *</label>
                      <input id="cadastro-pessoas-razao-social" required value={pj.razaoSocial} onChange={(e) => setPj((p) => ({ ...p, razaoSocial: e.target.value }))} {...campos.props("razaoSocial")} className={campos.cls("razaoSocial", inputCls)} />
                      <MensagemCampo campos={campos} nome="razaoSocial" />
                    </div>
                    <div className="flex-1">
                      <label htmlFor="cadastro-pessoas-fantasia" className={labelCls}>Fantasia</label>
                      <input id="cadastro-pessoas-fantasia" value={pj.fantasia} onChange={(e) => setPj((p) => ({ ...p, fantasia: e.target.value }))} className={inputCls} />
                    </div>
                  </div>

                  {/* Linha 3: CEP | Endereço | Nº | Cod. Município */}
                  <div className="flex flex-wrap gap-3">
                    <div className="w-28">
                      <label htmlFor="cadastro-pessoas-cep-3" className={labelCls}>CEP {cepLoadingPj && <span className="text-brand-500 font-normal normal-case">buscando...</span>}</label>
                      <input id="cadastro-pessoas-cep-3"
                        value={pj.cep}
                        onChange={(e) => setPj((p) => ({ ...p, cep: e.target.value }))}
                        onBlur={() => buscarCep(pj.cep, setCepLoadingPj, (d) => setPj((p) => ({ ...p, endereco: d.logradouro, bairro: d.bairro, cidade: d.localidade, uf: d.uf, codMunicipio: d.ibge })))}
                        placeholder="00000-000"
                        className={inputCls}
                      />
                    </div>
                    <div className="flex-1">
                      <label htmlFor="cadastro-pessoas-endereco-3" className={labelCls}>Endereço</label>
                      <input id="cadastro-pessoas-endereco-3" value={pj.endereco} onChange={(e) => setPj((p) => ({ ...p, endereco: e.target.value }))} placeholder="Rua, Av., etc." className={inputCls} />
                    </div>
                    <div className="w-20">
                      <label htmlFor="cadastro-pessoas-n-2" className={labelCls}>Nº</label>
                      <input id="cadastro-pessoas-n-2" value={pj.numero} onChange={(e) => setPj((p) => ({ ...p, numero: e.target.value }))} className={inputCls} />
                    </div>
                    <div className="w-32">
                      <label htmlFor="cadastro-pessoas-cod-municipio-2" className={labelCls}>Cod. Município</label>
                      <input id="cadastro-pessoas-cod-municipio-2" value={pj.codMunicipio} onChange={(e) => setPj((p) => ({ ...p, codMunicipio: e.target.value }))} className={inputCls} />
                    </div>
                  </div>

                  {/* Linha 4: Complemento | Bairro */}
                  <div className="flex flex-wrap gap-3">
                    <div className="flex-1">
                      <label htmlFor="cadastro-pessoas-complemento-3" className={labelCls}>Complemento</label>
                      <input id="cadastro-pessoas-complemento-3" value={pj.complemento} onChange={(e) => setPj((p) => ({ ...p, complemento: e.target.value }))} className={inputCls} />
                    </div>
                    <div className="flex-1">
                      <label htmlFor="cadastro-pessoas-bairro-3" className={labelCls}>Bairro</label>
                      <input id="cadastro-pessoas-bairro-3" value={pj.bairro} onChange={(e) => setPj((p) => ({ ...p, bairro: e.target.value }))} className={inputCls} />
                    </div>
                  </div>

                  {/* Linha 5: Cidade | UF | CNAE */}
                  <div className="flex flex-wrap gap-3">
                    <div className="w-[208px]">
                      <label htmlFor="cadastro-pessoas-cidade-3" className={labelCls}>Cidade</label>
                      <input id="cadastro-pessoas-cidade-3" value={pj.cidade} onChange={(e) => setPj((p) => ({ ...p, cidade: e.target.value }))} className={inputCls} />
                    </div>
                    <div className="w-20">
                      <label htmlFor="cadastro-pessoas-uf-4" className={labelCls}>UF</label>
                      <select id="cadastro-pessoas-uf-4" value={pj.uf} onChange={(e) => setPj((p) => ({ ...p, uf: e.target.value }))} className={selectCls}>
                        <option value="">—</option>
                        {UF_ESTADOS.map((u) => <option key={u} value={u}>{u}</option>)}
                      </select>
                    </div>
                    <div className="w-32">
                      <label htmlFor="cadastro-pessoas-cnae" className={labelCls + " flex items-center gap-1"}>
                        CNAE
                        <a href="https://cnae.ibge.gov.br/" target="_blank" rel="noopener noreferrer" title="Consulta CNAE" className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-full bg-brand-500 text-white text-3xs font-bold hover:bg-brand-600 transition flex-shrink-0">?</a>
                      </label>
                      <input id="cadastro-pessoas-cnae" value={pj.cnae} onChange={(e) => setPj((p) => ({ ...p, cnae: e.target.value }))} placeholder="0000-0/00" className={inputCls} />
                    </div>
                  </div>

                  {/* Reforma tributária (IBS/CBS) na NFS-e */}
                  <fieldset className="border border-gray-200 dark:border-gray-700 rounded-lg p-3 space-y-3">
                    <legend className={labelCls + " px-1"}>Reforma tributária na NFS-e (IBS/CBS)</legend>
                    <div className="flex flex-wrap gap-3">
                      <div className="flex-[2] min-w-[300px]">
                        <label htmlFor="cadastro-pessoas-operacao-ente-gov" className={labelCls}>Operação com ente governamental</label>
                        <select id="cadastro-pessoas-operacao-ente-gov" value={pj.operacaoEnteGov} onChange={(e) => setPj((p) => ({ ...p, operacaoEnteGov: e.target.value, ...(e.target.value ? {} : { enteGov: "", enteGovDescricao: "" }) }))} className={selectCls}>
                          <option value="">Não é ente governamental</option>
                          {OPERACOES_ENTE_GOV.map(([v, r]) => <option key={v} value={v}>{r}</option>)}
                        </select>
                      </div>
                      {pj.operacaoEnteGov && (
                        <div className="w-48">
                          <label htmlFor="cadastro-pessoas-ente-gov" className={labelCls}>Ente governamental</label>
                          <select id="cadastro-pessoas-ente-gov" value={pj.enteGov} onChange={(e) => setPj((p) => ({ ...p, enteGov: e.target.value }))} className={selectCls}>
                            <option value="">Selecione</option>
                            {ENTES_GOV.map(([v, r]) => <option key={v} value={v}>{r}</option>)}
                          </select>
                        </div>
                      )}
                      {pj.operacaoEnteGov && pj.enteGov === "9" && (
                        <div className="flex-1 min-w-[200px]">
                          <label htmlFor="cadastro-pessoas-ente-gov-descricao" className={labelCls}>Qual ente</label>
                          <input id="cadastro-pessoas-ente-gov-descricao" maxLength={100} value={pj.enteGovDescricao} onChange={(e) => setPj((p) => ({ ...p, enteGovDescricao: e.target.value }))} placeholder="Ex: Comitê Gestor do IBS" className={inputCls} />
                        </div>
                      )}
                    </div>
                    <div className="max-w-md">
                      <label htmlFor="cadastro-pessoas-destinatario-servico" className={labelCls}>Destinatário do serviço</label>
                      <select id="cadastro-pessoas-destinatario-servico" value={pj.destinatarioServico} onChange={(e) => setPj((p) => ({ ...p, destinatarioServico: e.target.value }))} className={selectCls}>
                        {DESTINATARIOS_SERVICO.map(([v, r]) => <option key={v} value={v}>{r}</option>)}
                      </select>
                    </div>
                  </fieldset>

                  {/* Linha 6: eMail | Site */}
                  <div className="flex flex-wrap gap-3">
                    <div className="flex-1">
                      <label htmlFor="cadastro-pessoas-email-2" className={labelCls}>eMail</label>
                      <input id="cadastro-pessoas-email-2" type="email" value={pj.email} onChange={(e) => setPj((p) => ({ ...p, email: e.target.value }))} placeholder="email@empresa.com" {...campos.props("email")} className={campos.cls("email", inputCls)} />
                      <MensagemCampo campos={campos} nome="email" />
                    </div>
                    <div className="flex-1">
                      <label htmlFor="cadastro-pessoas-site" className={labelCls}>Site</label>
                      <input id="cadastro-pessoas-site" value={pj.site} onChange={(e) => setPj((p) => ({ ...p, site: e.target.value }))} placeholder="www.empresa.com.br" className={inputCls} />
                    </div>
                  </div>

                  {/* Linha 7: Telefone | Celular | Vendedor/Parceiro */}
                  <div className="flex flex-wrap gap-3">
                    <div className="w-32">
                      <label htmlFor="cadastro-pessoas-telefone-3" className={labelCls}>Telefone</label>
                      <input id="cadastro-pessoas-telefone-3" value={pj.telefone} onChange={(e) => setPj((p) => ({ ...p, telefone: maskPhone(e.target.value) }))} placeholder="(61) 3333-3333" className={inputCls} />
                    </div>
                    <div className="w-32">
                      <label htmlFor="cadastro-pessoas-celular-3" className={labelCls}>Celular</label>
                      <input id="cadastro-pessoas-celular-3" value={pj.celular} onChange={(e) => setPj((p) => ({ ...p, celular: maskPhone(e.target.value) }))} placeholder="(61) 99999-9999" className={inputCls} />
                    </div>
                    <div className="w-32">
                      <label htmlFor="cadastro-pessoas-vendedor-parceiro-2" className={labelCls}>Vendedor/Parceiro</label>
                      <select id="cadastro-pessoas-vendedor-parceiro-2" value={pj.vendedorParceiro} onChange={(e) => setPj((p) => ({ ...p, vendedorParceiro: e.target.value }))} className={selectCls}>
                        <option value="">— Selecione —</option>
                        {vendedores.map(v => (
                          <option key={v.id} value={String(v.id)}>{v.nome}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Linha 8: Representante | Cargo | Celular Repres. */}
                  <div className="flex flex-wrap gap-3">
                    <div className="flex-1">
                      <label htmlFor="cadastro-pessoas-representante" className={labelCls}>Representante</label>
                      <input id="cadastro-pessoas-representante" value={pj.representante} onChange={(e) => setPj((p) => ({ ...p, representante: e.target.value }))} className={inputCls} />
                    </div>
                    <div className="w-36">
                      <label htmlFor="cadastro-pessoas-cargo" className={labelCls}>Cargo</label>
                      <input id="cadastro-pessoas-cargo" value={pj.cargo} onChange={(e) => setPj((p) => ({ ...p, cargo: e.target.value }))} className={inputCls} />
                    </div>
                    <div className="w-36">
                      <label htmlFor="cadastro-pessoas-celular-repres" className={labelCls}>Celular Repres.</label>
                      <input id="cadastro-pessoas-celular-repres" value={pj.celularRepresentante} onChange={(e) => setPj((p) => ({ ...p, celularRepresentante: maskPhone(e.target.value) }))} placeholder="(61) 99999-9999" className={inputCls} />
                    </div>
                  </div>

                  {/* Linha 10: Ramo Atividade | Tabela Honorários | Valor-hora | Código Contábil */}
                  <div className="flex flex-wrap gap-3">
                    <div className="flex-1">
                      <label htmlFor="cadastro-pessoas-ramo-da-atividade-2" className={labelCls}>Ramo da Atividade</label>
                      <ComCadastroRapido tipo="ramos-atividade" nomeItem="ramo da atividade" aoCriar={(i) => { setRamosAtividade((l) => comItemNovo(l, i)); setPj((p) => ({ ...p, ramoAtividade: i.descricao })); }}>
                        <select id="cadastro-pessoas-ramo-da-atividade-2" value={pj.ramoAtividade} onChange={(e) => setPj((p) => ({ ...p, ramoAtividade: e.target.value }))} className={selectCls}>
                          <option value="">— Selecione —</option>
                          {ramosAtividade.map(r => <option key={r.id} value={r.descricao}>{r.descricao}</option>)}
                        </select>
                      </ComCadastroRapido>
                    </div>
                    {(user?.isMasterTenant || user?.modules?.includes('juridico')) && (
                    <div className="flex-1">
                      <label htmlFor="cadastro-pessoas-tabela-de-honorarios-2" className={labelCls}>Tabela de Honorários</label>
                      <ComCadastroRapido tipo="tabela-honorarios" nomeItem="tabela de honorários" aoCriar={(i) => { setTabelasHonorarios((l) => comItemNovo(l, i)); setPj((p) => ({ ...p, tabelaHonorarios: i.descricao })); }}>
                        <select id="cadastro-pessoas-tabela-de-honorarios-2" value={pj.tabelaHonorarios} onChange={(e) => setPj((p) => ({ ...p, tabelaHonorarios: e.target.value }))} className={selectCls}>
                          <option value="">— Selecione —</option>
                          {tabelasHonorarios.map(t => <option key={t.id} value={t.descricao}>{t.descricao}</option>)}
                        </select>
                      </ComCadastroRapido>
                    </div>
                    )}
                    <div className="w-32">
                      <label htmlFor="cadastro-pessoas-valor-hora-2" className={labelCls}>Valor-hora</label>
                      <input id="cadastro-pessoas-valor-hora-2" value={pj.valorHora} onChange={(e) => setPj((p) => ({ ...p, valorHora: e.target.value }))} placeholder="R$ 0,00" className={inputCls} />
                    </div>
                    <div className="w-32">
                      <label htmlFor="cadastro-pessoas-indice-2" className={labelCls}>Índice</label>
                      <select id="cadastro-pessoas-indice-2" value={pj.indiceCorrecao} onChange={(e) => setPj((p) => ({ ...p, indiceCorrecao: e.target.value }))} className={selectCls}>
                        <option value="">— Selecione —</option>
                        {indicesCorrecao.map(i => <option key={i} value={i}>{i}</option>)}
                      </select>
                    </div>
                    <div className="w-32">
                      <label htmlFor="cadastro-pessoas-codigo-contabil" className={labelCls}>Código Contábil</label>
                      <input id="cadastro-pessoas-codigo-contabil" value={pj.codigoContabil} onChange={(e) => setPj((p) => ({ ...p, codigoContabil: e.target.value }))} className={inputCls} />
                    </div>
                  </div>

                  {/* Observações */}
                  <div>
                    <label htmlFor="cadastro-pessoas-observacoes-2" className={labelCls}>Observações</label>
                    <textarea id="cadastro-pessoas-observacoes-2" value={pj.observacoes} onChange={(e) => setPj((p) => ({ ...p, observacoes: e.target.value }))} placeholder="Observações gerais..." className={textareaCls} />
                  </div>
                </div>
              )}

              <div className="flex gap-3 pt-4 border-t border-gray-100 dark:border-gray-700">
                <button type="button" onClick={closeModal} className="flex-1 py-2 border border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700 transition text-sm font-medium">
                  Cancelar
                </button>
                {(editing ? pode.canEdit : pode.canCreate) && <button type="submit" disabled={saving} className="flex-1 py-2 bg-brand-600 hover:bg-brand-700 disabled:bg-brand-400 text-white rounded-xl transition text-sm font-medium flex items-center justify-center gap-2">
                  {saving && <Loader2 size={16} className="animate-spin" />}
                  Gravar
                </button>}
              </div>
            </form>
            </>)}
          </div>
        </Janela>
      )}

      {/* Modal Relatório de Cadastro */}
      {printModal.open && (
        <Janela aoFechar={() => setPrintModal({ open: false, loading: false, pessoa: null, contatos: [] })} className="fixed inset-0 bg-black/50 z-janela flex items-center justify-center px-4">
          <div id="__report_print_root__" className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col">
            {/* Header */}
            <div className="no-print flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-gray-700 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-brand-100 dark:bg-brand-900/30 flex items-center justify-center text-brand-600">
                  <BarChart2 size={18} />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-gray-800 dark:text-white">Relatório de Cadastro</h2>
                  {printModal.pessoa && <p className="text-xs text-gray-500">{printModal.pessoa.nome || printModal.pessoa.razaoSocial}</p>}
                </div>
              </div>
              <button aria-label="Fechar" onClick={() => setPrintModal({ open: false, loading: false, pessoa: null, contatos: [] })} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"><X size={20} /></button>
            </div>

            {/* Conteúdo */}
            <div className="overflow-y-auto flex-1 p-6 text-sm">
              {printModal.loading ? (
                <div className="flex flex-col items-center justify-center py-16 gap-3">
                  <Loader2 size={32} className="animate-spin text-brand-500" />
                  <p className="text-sm text-gray-500">Carregando dados...</p>
                </div>
              ) : printModal.pessoa ? (() => {
                const p = printModal.pessoa;
                const isPj = p.tipo === 'pj' || !!(p.cnpj) || ((p.cpfCnpj || '').replace(/\D/g, '').length > 11);
                const tiposAtivos = TIPO_BADGES.filter(b => p[b.key]);
                const field = (label: string, value: string | null | undefined) => (
                  <div>
                    <p className="text-3xs font-bold uppercase tracking-wide text-gray-400 mb-0.5">{label}</p>
                    <p className="text-sm text-gray-800 dark:text-white">{value || '—'}</p>
                  </div>
                );
                return (
                  <div className="space-y-5">
                    {/* Identificação */}
                    <div>
                      <div className="flex items-center gap-2 mb-3">
                        <h3 className="text-2xs font-bold uppercase tracking-widest text-gray-400">Dados Gerais</h3>
                        <div className="flex-1 h-px bg-gray-100 dark:bg-gray-700" />
                      </div>
                      <div className="grid grid-cols-3 gap-4">
                        {field(isPj ? 'Razão Social' : 'Nome', p.nome || p.razaoSocial)}
                        {isPj ? field('Fantasia', p.fantasia) : field('Tratamento', p.tratamento)}
                        {field(isPj ? 'CNPJ' : 'CPF', p.cpfCnpj || p.cnpj || p.cpf)}
                        {isPj
                          ? <>{field('Insc. Estadual', p.inscricaoEstadual)}{field('Insc. Municipal', p.inscricaoMunicipal)}{field('CNAE', p.cnae)}</>
                          : <>{field('RG', p.rg)}{field('Nascimento', p.dataNascimento)}{field('Sexo', p.sexo === 'M' ? 'Masculino' : p.sexo === 'F' ? 'Feminino' : p.sexo)}</>
                        }
                        {field('E-mail', p.email)}
                        {field('Telefone', p.telefone)}
                        {field('Celular', p.celular)}
                        {field('Ramo de Atividade', p.ramoAtividade)}
                        {field('Retenção ISS', p.retencaoIss ? 'Sim' : 'Não')}
                      </div>
                      {tiposAtivos.length > 0 && (
                        <div className="flex gap-2 mt-3 flex-wrap">
                          {tiposAtivos.map(b => (
                            <span key={b.key} className={`text-xs px-2.5 py-0.5 rounded-full font-semibold ${b.color}`}>{b.title}</span>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Endereço */}
                    <div>
                      <div className="flex items-center gap-2 mb-3">
                        <h3 className="text-2xs font-bold uppercase tracking-widest text-gray-400">Endereço</h3>
                        <div className="flex-1 h-px bg-gray-100 dark:bg-gray-700" />
                      </div>
                      <div className="grid grid-cols-3 gap-4">
                        {field('CEP', p.cep)}
                        {field('Endereço', [p.endereco, p.numero].filter(Boolean).join(', '))}
                        {field('Complemento', p.complemento)}
                        {field('Bairro', p.bairro)}
                        {field('Cidade', p.cidade)}
                        {field('UF', p.uf)}
                      </div>
                    </div>

                    {/* Representante (PJ) */}
                    {isPj && (p.representante || p.cargo) && (
                      <div>
                        <div className="flex items-center gap-2 mb-3">
                          <h3 className="text-2xs font-bold uppercase tracking-widest text-gray-400">Representante</h3>
                          <div className="flex-1 h-px bg-gray-100 dark:bg-gray-700" />
                        </div>
                        <div className="grid grid-cols-3 gap-4">
                          {field('Nome', p.representante)}
                          {field('Cargo', p.cargo)}
                          {field('Celular', p.celularRepresentante)}
                        </div>
                      </div>
                    )}

                    {/* Contatos */}
                    <div>
                      <div className="flex items-center gap-2 mb-3">
                        <h3 className="text-2xs font-bold uppercase tracking-widest text-gray-400">Contatos</h3>
                        <div className="flex-1 h-px bg-gray-100 dark:bg-gray-700" />
                      </div>
                      {printModal.contatos.length === 0 ? (
                        <p className="text-xs text-gray-400 italic">Nenhum contato cadastrado.</p>
                      ) : (
                        <div className="overflow-x-auto rounded-xl border border-gray-100 dark:border-gray-700">
                          <table className="w-full text-xs">
                            <thead className="bg-gray-50 dark:bg-gray-700">
                              <tr>{['Nome','Tipo','Financeiro','E-mail','Telefone','Celular'].map(h => (
                                <th key={h} className="px-3 py-2 text-left text-2xs font-semibold text-gray-500 uppercase tracking-wider">{h}</th>
                              ))}</tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                              {printModal.contatos.map(c => (
                                <tr key={c.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/50">
                                  <td className="px-3 py-2 text-gray-800 dark:text-white font-medium">{c.nome}</td>
                                  <td className="px-3 py-2 text-gray-500">{c.tipoContato || '—'}</td>
                                  <td className="px-3 py-2">{c.financeiro ? <span className="text-green-600 font-semibold">Sim</span> : <span className="text-gray-400">Não</span>}</td>
                                  <td className="px-3 py-2 text-gray-500">{c.email || '—'}</td>
                                  <td className="px-3 py-2 text-gray-500">{c.telefone || '—'}</td>
                                  <td className="px-3 py-2 text-gray-500">{c.celular || '—'}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })() : null}
            </div>

            {/* Footer com botões */}
            {!printModal.loading && printModal.pessoa && (
              <div className="no-print flex items-center justify-between px-6 py-4 border-t border-gray-100 dark:border-gray-700 shrink-0">
                <p className="text-xs text-gray-400">ID {printModal.pessoa?.id}</p>
                <div className="flex gap-3">
                  <button onClick={() => setPrintModal({ open: false, loading: false, pessoa: null, contatos: [] })} className="px-4 py-2 border border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700 transition text-sm font-medium">Fechar</button>
                  <button onClick={handleDoPrint} className="flex items-center gap-2 px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white rounded-xl text-sm font-medium transition">
                    <Printer size={15} /> Imprimir / Salvar PDF
                  </button>
                </div>
              </div>
            )}
          </div>
        </Janela>
      )}

      {/* Modal Configurar Produtos Contratados */}
      {contratoModal.open && (
        <Janela aoFechar={() => setContratoModal(m => ({ ...m, open: false }))} className="fixed inset-0 bg-black/50 z-janela flex items-center justify-center px-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[92vh] flex flex-col">
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-gray-700 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-brand-100 dark:bg-brand-900/30 flex items-center justify-center text-brand-600">
                  <Settings size={18} />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-gray-800 dark:text-white">Produtos Contratados</h2>
                  {contratoModal.pessoa && <p className="text-xs text-gray-500">{contratoModal.pessoa.nome}</p>}
                </div>
              </div>
              <button aria-label="Fechar" onClick={() => setContratoModal(m => ({ ...m, open: false }))} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"><X size={20} /></button>
            </div>

            {/* Conteúdo */}
            <div className="overflow-y-auto flex-1 px-6 py-5 space-y-6">
              {contratoModal.loading ? (
                <div className="flex flex-col items-center justify-center py-12 gap-3">
                  <Loader2 size={32} className="animate-spin text-brand-500" />
                  <p className="text-sm text-gray-500">Carregando configuração...</p>
                </div>
              ) : (
                <>
                  {/* Contrato */}
                  <div>
                    <div className="flex items-center gap-2 mb-3">
                      <p className="text-2xs font-bold uppercase tracking-widest text-gray-400">Contrato</p>
                      <div className="flex-1 h-px bg-gray-100 dark:bg-gray-700" />
                    </div>
                    <div className="flex gap-4 items-start">
                      <div className="flex-1">
                        <label htmlFor="cadastro-pessoas-status-do-contrato" className="block text-rotulo font-medium text-gray-500 mb-1">Status do Contrato</label>
                        <select id="cadastro-pessoas-status-do-contrato"
                          value={contratoForm.statusContrato}
                          onChange={e => setContratoForm(f => ({ ...f, statusContrato: e.target.value }))}
                          className={inputCls}
                        >
                          <option value="ativo">Ativo</option>
                          <option value="suspenso">Suspenso</option>
                          <option value="cancelado">Cancelado</option>
                          <option value="trial">Trial</option>
                        </select>
                      </div>
                      {contratoForm.statusContrato === 'trial' && (
                        <div className="w-48">
                          <label htmlFor="cadastro-pessoas-dias-de-trial" className="block text-rotulo font-medium text-gray-500 mb-1">Dias de Trial</label>
                          <input id="cadastro-pessoas-dias-de-trial"
                            type="number"
                            min="1"
                            value={contratoForm.diasTrial}
                            onChange={e => setContratoForm(f => ({ ...f, diasTrial: e.target.value }))}
                            placeholder="Ex: 30"
                            className={inputCls}
                          />
                          <p className="text-2xs text-gray-400 mt-1">Após esse prazo, o acesso será suspenso automaticamente.</p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Módulos Principais */}
                  <div>
                    <div className="flex items-center gap-2 mb-3">
                      <p className="text-2xs font-bold uppercase tracking-widest text-gray-400">Sistemas Principais</p>
                      <div className="flex-1 h-px bg-gray-100 dark:bg-gray-700" />
                    </div>
                    <div className="space-y-3">
                      {/* Administrativo */}
                      <label className="flex items-center justify-between p-3 border border-gray-100 dark:border-gray-700 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700/50 cursor-pointer transition">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                            <Database size={15} className="text-blue-600" />
                          </div>
                          <div>
                            <p className="text-sm font-medium text-gray-800 dark:text-white">Administrativo</p>
                            <p className="text-xs text-gray-500">Gestão de pessoas, documentos e configurações</p>
                          </div>
                        </div>
                        <input type="checkbox" checked={contratoForm.modAdministrativo} onChange={e => setContratoForm(f => ({ ...f, modAdministrativo: e.target.checked }))} className="w-4 h-4 text-brand-600 rounded" />
                      </label>

                      {/* Financeiro */}
                      <label className="flex items-center justify-between p-3 border border-gray-100 dark:border-gray-700 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700/50 cursor-pointer transition">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                            <BarChart2 size={15} className="text-green-600" />
                          </div>
                          <div>
                            <p className="text-sm font-medium text-gray-800 dark:text-white">Financeiro</p>
                            <p className="text-xs text-gray-500">Contas a pagar, receber, fluxo de caixa</p>
                          </div>
                        </div>
                        <input type="checkbox" checked={contratoForm.modFinanceiro} onChange={e => setContratoForm(f => ({ ...f, modFinanceiro: e.target.checked }))} className="w-4 h-4 text-brand-600 rounded" />
                      </label>

                      {/* Jurídico */}
                      <div className="border border-gray-100 dark:border-gray-700 rounded-xl overflow-hidden">
                        <label className="flex items-center justify-between p-3 hover:bg-gray-50 dark:hover:bg-gray-700/50 cursor-pointer transition">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-lg bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center">
                              <ClipboardList size={15} className="text-purple-600" />
                            </div>
                            <div>
                              <p className="text-sm font-medium text-gray-800 dark:text-white">Jurídico</p>
                              <p className="text-xs text-gray-500">Gestão de processos e casos jurídicos</p>
                            </div>
                          </div>
                          <input type="checkbox" checked={contratoForm.modJuridico} onChange={e => setContratoForm(f => ({ ...f, modJuridico: e.target.checked }))} className="w-4 h-4 text-brand-600 rounded" />
                        </label>
                        {contratoForm.modJuridico && (
                          <div className="px-3 pb-3 bg-purple-50 dark:bg-purple-900/10 border-t border-purple-100 dark:border-purple-800">
                            <label htmlFor="cadastro-pessoas-quantidade-de-processos-contra" className="block text-rotulo font-medium text-purple-600 mb-1 mt-2">Quantidade de Processos Contratados</label>
                            <input id="cadastro-pessoas-quantidade-de-processos-contra"
                              type="number"
                              min="1"
                              value={contratoForm.processosJuridico}
                              onChange={e => setContratoForm(f => ({ ...f, processosJuridico: e.target.value }))}
                              placeholder="Ex: 100"
                              className="w-48 px-3 py-2 text-sm border border-purple-200 dark:border-purple-700 rounded-xl bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-purple-500"
                            />
                          </div>
                        )}
                      </div>


                      {/* WhatsApp */}
                      <label className="flex items-center justify-between p-3 border border-gray-100 dark:border-gray-700 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700/50 cursor-pointer transition">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center">
                            <Phone size={15} className="text-emerald-600" />
                          </div>
                          <div>
                            <p className="text-sm font-medium text-gray-800 dark:text-white">Módulo WhatsApp</p>
                            <p className="text-xs text-gray-500">Integração e automação via WhatsApp</p>
                          </div>
                        </div>
                        <input type="checkbox" checked={contratoForm.modWhatsapp} onChange={e => setContratoForm(f => ({ ...f, modWhatsapp: e.target.checked }))} className="w-4 h-4 text-brand-600 rounded" />
                      </label>
                    </div>
                  </div>

                  {/* Módulos Exclusivos */}
                  <div>
                    <div className="flex items-center gap-2 mb-3">
                      <p className="text-2xs font-bold uppercase tracking-widest text-gray-400">Módulos Exclusivos</p>
                      <div className="flex-1 h-px bg-gray-100 dark:bg-gray-700" />
                    </div>
                    {recursosList.length > 0 && (
                      <div className="space-y-2 mb-4" role="group" aria-label="Recursos exclusivos">
                        <p className="text-xs text-gray-500">Cada recurso fica dentro de um módulo: só aparece para o cliente que contratou esse módulo.</p>
                        {recursosList.map(r => (
                          <label key={r.featureKey} className="flex items-center justify-between p-3 border border-gray-100 dark:border-gray-700 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700/50 cursor-pointer transition">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-lg bg-purple-50 dark:bg-purple-900/30 flex items-center justify-center">
                                <Scale size={15} className="text-purple-600" />
                              </div>
                              <div>
                                <p className="text-sm font-medium text-gray-800 dark:text-white">{r.nome}{r.moduleCode && <span className="ml-1.5 text-xs font-normal text-gray-400">({NOME_MODULO[r.moduleCode] ?? r.moduleCode})</span>}</p>
                                <p className="text-xs text-gray-500">{r.descricao}</p>
                              </div>
                            </div>
                            <input
                              type="checkbox"
                              aria-label={r.nome}
                              checked={contratoForm.recursos.includes(r.featureKey)}
                              onChange={e => setContratoForm(f => ({
                                ...f,
                                recursos: e.target.checked
                                  ? [...f.recursos, r.featureKey]
                                  : f.recursos.filter(k => k !== r.featureKey),
                              }))}
                              className="w-4 h-4 text-brand-600 rounded"
                            />
                          </label>
                        ))}
                      </div>
                    )}
                    {modulosExclusivosList.length > 0 && (
                      <div className="space-y-2 mb-4">
                        {modulosExclusivosList.map(m => (
                          <label key={m.id} className="flex items-center justify-between p-3 border border-gray-100 dark:border-gray-700 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700/50 cursor-pointer transition">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-lg bg-gray-100 dark:bg-gray-700 flex items-center justify-center">
                                <Settings size={15} className="text-gray-500" />
                              </div>
                              <span className="text-sm font-medium text-gray-800 dark:text-white">{m.nome}</span>
                            </div>
                            <input
                              type="checkbox"
                              checked={contratoForm.modulosExclusivos.includes(m.id)}
                              onChange={e => setContratoForm(f => ({
                                ...f,
                                modulosExclusivos: e.target.checked
                                  ? [...f.modulosExclusivos, m.id]
                                  : f.modulosExclusivos.filter(id => id !== m.id),
                              }))}
                              className="w-4 h-4 text-brand-600 rounded"
                            />
                          </label>
                        ))}
                      </div>
                    )}

                    {modulosExclusivosList.length === 0 && recursosList.length === 0 && (
                      <p className="text-xs text-gray-400 italic">Nenhum módulo exclusivo cadastrado no sistema.</p>
                    )}
                  </div>
                </>
              )}
            </div>

            {/* Footer */}
            {!contratoModal.loading && (
              <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-100 dark:border-gray-700 shrink-0">
                <button onClick={() => setContratoModal(m => ({ ...m, open: false }))} className="px-4 py-2 border border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700 transition text-sm font-medium">Fechar</button>
                <button onClick={saveContrato} disabled={contratoModal.saving} className="flex items-center gap-2 px-4 py-2 bg-brand-600 hover:bg-brand-700 disabled:bg-brand-400 text-white rounded-xl text-sm font-medium transition">
                  {contratoModal.saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
                  Gravar
                </button>
              </div>
            )}
          </div>
        </Janela>
      )}
    </div>
  );
};

export default CadastroPessoasPage;
