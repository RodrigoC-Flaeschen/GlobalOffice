/*
 * ConsultaPessoasPage — consulta e listagem de pessoas (somente leitura)
 * Rota: /cadastros/consulta-pessoas
 * Filtros: Nome/Razão Social (autocomplete), Mês Nascimento, Cidade, Bairro, UF,
 *          Grupos de Clientes, Tipo de Pessoa, Sexo
 */

import React, { useState, useCallback, useEffect, useRef } from "react";
import { Search, Loader2, Users, Printer, ChevronDown, Eraser, X, Eye, FileText } from "lucide-react";
import { inputCls, labelCls, thIdCls, tdIdCls } from '../../../styles/form';
import { IdBadge } from '../../../components/common/IdBadge';
import { Pagination } from '../../../components/common/Pagination';
import { usePagination } from '../../../hooks/usePagination';
import { api } from '../../../services/api';
import { useToast } from '../../../hooks/useToast';
import { Toast } from '../../../components/common/Toast';
import { htmlSeguro } from "../../../utils/htmlSeguro";
import { Janela } from "../../../components/ui/Janela";
import { cor } from "../../../styles/cores";
import { EsqueletoFormulario, EsqueletoTabela } from "../../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../../components/ui/ErroCarregamento";
import { ListaVazia } from "../../../components/ui/ListaVazia";
import { useEstadoNaUrl } from "../../../hooks/useEstadoNaUrl";

import { useOrdenacao } from "../../../hooks/useOrdenacao";
import { ThOrdenavel } from "../../../components/ui/ThOrdenavel";
interface Pessoa {
  id: number | string;
  nome: string;
  cpfCnpj?: string;
  cep?: string;
  endereco?: string;
  numero?: string;
  complemento?: string;
  bairro?: string;
  cidade?: string;
  uf?: string;
  sexo?: string;
  telefone?: string;
  celular?: string;
  email?: string;
  tipoCliente?: boolean;
  tipoFornecedor?: boolean;
  tipoVendedor?: boolean;
  tipoAuxiliar?: boolean;
  tipoFuncionario?: boolean;
  tipoParteAdversa?: boolean;
}

const BADGES_CONFIG = [
  { key: 'tipoCliente' as const,     label: 'C',  title: 'Cliente',        color: 'bg-blue-100 text-blue-700' },
  { key: 'tipoFornecedor' as const,  label: 'F',  title: 'Fornecedor',     color: 'bg-green-100 text-green-700' },
  { key: 'tipoVendedor' as const,    label: 'V',  title: 'Vendedor',       color: 'bg-purple-100 text-purple-700' },
  { key: 'tipoAuxiliar' as const,    label: 'A',  title: 'Auxiliar',       color: 'bg-yellow-100 text-yellow-700' },
  { key: 'tipoFuncionario' as const, label: 'Fu', title: 'Funcionário',    color: 'bg-orange-100 text-orange-700' },
  { key: 'tipoParteAdversa' as const,label: 'PA', title: 'Parte Adversa',  color: 'bg-red-100 text-red-700' },
];

interface GrupoOption {
  id: number;
  descricao: string;
}

interface Filtros {
  nome: string;
  nascimentoMes: string;
  vendedorNome: string;
  cidade: string;
  bairro: string;
  uf: string;
  profissao: string;
  grupoId: string;
  tipoPessoa: "todos" | "pf" | "pj";
  sexo: "todos" | "feminino" | "masculino";
}

const emptyFiltros: Filtros = {
  nome: "",
  nascimentoMes: "",
  vendedorNome: "",
  cidade: "",
  bairro: "",
  uf: "",
  profissao: "",
  grupoId: "",
  tipoPessoa: "todos",
  sexo: "todos",
};

const MESES = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];

const MODELOS_ETIQUETA_PIMACO = [
  "Formulário Contínuo 88,7 x 25,1 mm (1 carreira)",
  "6080 — 25,4 x 66,7 mm (Carta, 30 etiquetas)",
  "6081 — 25,4 x 101,6 mm (Carta, 20 etiquetas)",
  "6082 — 38,1 x 99,1 mm (Carta, 14 etiquetas)",
  "6083 — 50,8 x 101,6 mm (Carta, 10 etiquetas)",
  "6180 — 16,9 x 44,5 mm (Carta, 60 etiquetas)",
  "A4258 — 25,4 x 66,7 mm (A4, 21 etiquetas)",
  "A4259 — 38,1 x 21,2 mm (A4, 65 etiquetas)",
  "A4260 — 63,5 x 38,1 mm (A4, 21 etiquetas)",
  "A4262 — 99,1 x 33,9 mm (A4, 16 etiquetas)",
  "A4341 — 99,1 x 67,7 mm (A4, 8 etiquetas)",
];

interface LabelLayout {
  continuous?: boolean;
  cols: number;
  rows: number;
  widthMm: number;
  heightMm: number;
  pageWidthMm: number;
  pageHeightMm: number;
}

const LABEL_LAYOUTS: Record<string, LabelLayout> = {
  "Formulário Contínuo 88,7 x 25,1 mm (1 carreira)": { continuous: true, cols: 1, rows: 1, widthMm: 88.7, heightMm: 25.1, pageWidthMm: 88.7, pageHeightMm: 25.1 },
  "6080 — 25,4 x 66,7 mm (Carta, 30 etiquetas)": { cols: 3, rows: 10, widthMm: 66.7, heightMm: 25.4, pageWidthMm: 215.9, pageHeightMm: 279.4 },
  "6081 — 25,4 x 101,6 mm (Carta, 20 etiquetas)": { cols: 2, rows: 10, widthMm: 101.6, heightMm: 25.4, pageWidthMm: 215.9, pageHeightMm: 279.4 },
  "6082 — 38,1 x 99,1 mm (Carta, 14 etiquetas)": { cols: 2, rows: 7, widthMm: 99.1, heightMm: 38.1, pageWidthMm: 215.9, pageHeightMm: 279.4 },
  "6083 — 50,8 x 101,6 mm (Carta, 10 etiquetas)": { cols: 2, rows: 5, widthMm: 101.6, heightMm: 50.8, pageWidthMm: 215.9, pageHeightMm: 279.4 },
  "6180 — 16,9 x 44,5 mm (Carta, 60 etiquetas)": { cols: 4, rows: 15, widthMm: 44.5, heightMm: 16.9, pageWidthMm: 215.9, pageHeightMm: 279.4 },
  "A4258 — 25,4 x 66,7 mm (A4, 21 etiquetas)": { cols: 3, rows: 7, widthMm: 66.7, heightMm: 25.4, pageWidthMm: 210, pageHeightMm: 297 },
  "A4259 — 38,1 x 21,2 mm (A4, 65 etiquetas)": { cols: 5, rows: 13, widthMm: 38.1, heightMm: 21.2, pageWidthMm: 210, pageHeightMm: 297 },
  "A4260 — 63,5 x 38,1 mm (A4, 21 etiquetas)": { cols: 3, rows: 7, widthMm: 63.5, heightMm: 38.1, pageWidthMm: 210, pageHeightMm: 297 },
  "A4262 — 99,1 x 33,9 mm (A4, 16 etiquetas)": { cols: 2, rows: 8, widthMm: 99.1, heightMm: 33.9, pageWidthMm: 210, pageHeightMm: 297 },
  "A4341 — 99,1 x 67,7 mm (A4, 8 etiquetas)": { cols: 2, rows: 4, widthMm: 99.1, heightMm: 67.7, pageWidthMm: 210, pageHeightMm: 297 },
};

const ConsultaPessoasPage: React.FC = () => {
  const [filtros, setFiltros] = useState<Filtros>(emptyFiltros);
  const [items, setItems] = useState<Pessoa[]>([]);
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");
  const itensFiltrados = React.useMemo(() => {
    if (!busca.trim()) return items;
    const q = busca.toLowerCase();
    return items.filter((p) =>
      [p.nome, p.cpfCnpj ?? "", p.cidade ?? "", p.email ?? ""].some((f) => f.toLowerCase().includes(q))
    );
  }, [items, busca]);
  const ordem = useOrdenacao(itensFiltrados);
  const { page, setPage, totalPages, paginatedItems, total, pageSize } = usePagination(ordem.itens, undefined, { naUrl: true });
  const [loading, setLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [searched, setSearched] = useState(false);
  const [detalhe, setDetalhe] = useState<Pessoa & Record<string, unknown> | null>(null);
  const [detalheLoading, setDetalheLoading] = useState(false);
  const [grupos, setGrupos] = useState<GrupoOption[]>([]);
  const [printLoading, setPrintLoading] = useState(false);
  const [previewModal, setPreviewModal] = useState<{ open: boolean; html: string }>({ open: false, html: "" });
  const previewIframeRef = useRef<HTMLIFrameElement>(null);
  const { toast, showToast } = useToast();

  // Opções de relatório
  const [opcaoRelatorio, setOpcaoRelatorio] = useState("relacao_cadastral");
  const [modeloEtiqueta, setModeloEtiqueta] = useState("");

  // Autocomplete state
  const [sugestoes, setSugestoes] = useState<string[]>([]);
  const [showSugestoes, setShowSugestoes] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoFilterRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const filterFnRef = useRef<() => void>(() => {});
  const inputRef = useRef<HTMLInputElement>(null);

  // Carregar grupos de clientes
  useEffect(() => {
    api.get("/v1/tabelas/grupos-clientes")
      .then((res) => {
        const data = res.data?.data ?? res.data ?? [];
        setGrupos(Array.isArray(data) ? data : []);
      })
      .catch(() => setGrupos([]));
  }, []);

  // Carregar profissões
  const [profissoes, setProfissoes] = useState<{ id: number; descricao: string }[]>([]);
  useEffect(() => {
    api.get("/v1/tabelas/profissoes")
      .then((res) => {
        const data = res.data?.data ?? res.data ?? [];
        setProfissoes(Array.isArray(data) ? data : []);
      })
      .catch(() => setProfissoes([]));
  }, []);

  // Autocomplete: busca sugestões ao digitar nome
  const handleNomeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setFiltros((prev) => ({ ...prev, nome: val }));

    if (debounceRef.current) clearTimeout(debounceRef.current);

    if (val.trim().length < 2) {
      setSugestoes([]);
      setShowSugestoes(false);
      return;
    }

    debounceRef.current = setTimeout(async () => {
      try {
        const res = await api.get(`/v1/pessoas?nome=${encodeURIComponent(val)}`);
        const data: Pessoa[] = Array.isArray(res.data) ? res.data : res.data?.data ?? [];
        const nomes = [...new Set(data.map((p) => p.nome))].slice(0, 8);
        setSugestoes(nomes);
        setShowSugestoes(nomes.length > 0);
      } catch {
        setSugestoes([]);
        setShowSugestoes(false);
      }
    }, 300);
  };

  const selecionarSugestao = (nome: string) => {
    setFiltros((prev) => ({ ...prev, nome }));
    setSugestoes([]);
    setShowSugestoes(false);
  };

  const setF = (field: keyof Filtros) => (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => setFiltros((prev) => ({ ...prev, [field]: e.target.value }));

  // Autocomplete: Vendedor — busca em Pessoas os registros marcados como vendedor
  const [vendedorSugestoes, setVendedorSugestoes] = useState<{ id: number; nome: string }[]>([]);
  const [vendedorDropdown, setVendedorDropdown] = useState(false);
  const vendedorRef = useRef<HTMLDivElement>(null);
  const skipVendedorSearchRef = useRef(false);

  useEffect(() => {
    if (skipVendedorSearchRef.current) { skipVendedorSearchRef.current = false; return; }
    const q = filtros.vendedorNome.trim();
    if (q.length < 2) { setVendedorSugestoes([]); setVendedorDropdown(false); return; }
    const timer = setTimeout(async () => {
      try {
        const res = await api.get("/v1/pessoas", { params: { nome: q, limit: 10, tipoVendedor: "true" } });
        const lista = Array.isArray(res.data) ? res.data : (res.data?.data ?? []);
        setVendedorSugestoes(lista.map((p: Pessoa) => ({ id: Number(p.id), nome: p.nome })));
        setVendedorDropdown(true);
      } catch { setVendedorSugestoes([]); }
    }, 300);
    return () => clearTimeout(timer);
  }, [filtros.vendedorNome]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (vendedorRef.current && !vendedorRef.current.contains(e.target as Node)) setVendedorDropdown(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const handleFilter = useCallback(async () => {
    setLoading(true);
    setErroCarga(false);
    setSearched(true);
    setShowSugestoes(false);
    try {
      const params = new URLSearchParams();
      Object.entries(filtros).forEach(([k, v]) => {
        if (v && v !== "todos") params.set(k, String(v));
      });
      const res = await api.get(`/v1/pessoas?${params}`);
      setItems(Array.isArray(res.data) ? res.data : res.data?.data ?? []);
    } catch {
      setItems([]);
      setErroCarga(true);
    } finally {
      setLoading(false);
    }
  }, [filtros]);

  // Mantém referências sempre atualizadas para evitar stale closures
  useEffect(() => { filterFnRef.current = handleFilter; }, [handleFilter]);

  // Carrega a listagem completa assim que a tela abre
  useEffect(() => {
    handleFilter();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const searchedRef = useRef(searched);
  useEffect(() => { searchedRef.current = searched; }, [searched]);

  // Auto-filtro: dispara busca automaticamente quando qualquer filtro muda
  useEffect(() => {
    const hasTextFilter = Object.entries(filtros).some(([k, v]) => {
      if (k === 'tipoPessoa' || k === 'sexo') return false;
      return v !== '';
    });
    const hasRadioFilter = filtros.tipoPessoa !== 'todos' || filtros.sexo !== 'todos';

    // Nunca buscou antes E todos os campos estão no valor padrão → não dispara busca
    if (!searchedRef.current && !hasTextFilter && !hasRadioFilter) return;

    if (autoFilterRef.current) clearTimeout(autoFilterRef.current);
    autoFilterRef.current = setTimeout(() => filterFnRef.current(), 400);

    return () => { if (autoFilterRef.current) clearTimeout(autoFilterRef.current); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtros]);

  const handleClear = () => {
    setFiltros(emptyFiltros);
    setItems([]);
    setSearched(false);
    setSugestoes([]);
    setShowSugestoes(false);
  };

  const TIPO_BADGES = [
    { key: 'tipoCliente', title: 'Cliente' },
    { key: 'tipoFornecedor', title: 'Fornecedor' },
    { key: 'tipoVendedor', title: 'Vendedor' },
    { key: 'tipoAuxiliar', title: 'Auxiliar' },
    { key: 'tipoFuncionario', title: 'Funcionário' },
    { key: 'tipoParteAdversa', title: 'Parte Adversa' },
  ];

  const buildPessoaHtml = (p: any, contatos: any[], now: string, isFirst: boolean) => {
    const isPj = p.tipo === 'pj' || ((p.cpfCnpj || '').replace(/\D/g, '').length > 11);
    const tiposBadges = TIPO_BADGES.filter(b => p[b.key]).map(b => `<span class="badge">${b.title}</span>`).join('');
    const contatosHTML = contatos.length > 0
      ? `<table><thead><tr><th>Nome</th><th>Tipo</th><th>Financeiro</th><th>E-mail</th><th>Telefone</th><th>Celular</th></tr></thead><tbody>${
          contatos.map((c: any) => `<tr><td>${c.nome||'—'}</td><td>${c.tipoContato||'—'}</td><td>${c.financeiro?'Sim':'Não'}</td><td>${c.email||'—'}</td><td>${c.telefone||'—'}</td><td>${c.celular||'—'}</td></tr>`).join('')
        }</tbody></table>`
      : `<p class="empty">Nenhum contato cadastrado.</p>`;

    return `<div class="pessoa-page${isFirst ? '' : ' page-break'}">
<div class="header-bar"><div class="system-name">GlobalOffice</div><div class="header-date">${now}</div></div>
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
</div>`;
  };

  const abrirDetalhe = async (id: number | string) => {
    setDetalheLoading(true);
    setDetalhe({} as Pessoa & Record<string, unknown>);
    try {
      const res = await api.get(`/v1/pessoas/${id}`);
      setDetalhe(res.data?.data ?? res.data);
    } catch {
      setDetalhe(null);
    } finally {
      setDetalheLoading(false);
    }
  };

  const buildResumoHtml = (pessoas: Pessoa[], now: string) => {
    const linhas = pessoas.map((p) => `
      <tr>
        <td>${p.nome}</td>
        <td>${p.cpfCnpj || '—'}</td>
        <td>${p.telefone || '—'}</td>
        <td>${p.celular || '—'}</td>
        <td>${p.uf || '—'}</td>
        <td>${p.sexo === 'F' ? 'F' : p.sexo === 'M' ? 'M' : '—'}</td>
      </tr>`).join('');

    return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"/><title>Extrato Resumido</title>
<style>
*{box-sizing:border-box;margin:0;padding:0}
html{background-color:#fff;color-scheme:light}
body{font-family:Arial,sans-serif;font-size:12px;color:#222;padding:28px;background-color:#fff}
.header-bar{display:flex;justify-content:space-between;align-items:center;margin-bottom:20px;padding-bottom:12px;border-bottom:2px solid ${cor.brand600}}
.system-name{font-size:22px;font-weight:800;color:${cor.brand600};letter-spacing:-0.5px}
.header-date{font-size:10px;color:#888}
.report-title{font-size:16px;font-weight:600;color:#333;margin-bottom:3px}
.report-count{font-size:11px;color:#888;margin-bottom:12px}
table{width:100%;border-collapse:collapse;margin-top:4px;font-size:11px}
th{background:${cor.gray100};text-align:left;padding:5px 8px;font-size:9px;text-transform:uppercase;color:#666;border:1px solid #ddd}
td{padding:5px 8px;border:1px solid ${cor.gray200}}tr:nth-child(even) td{background:${cor.gray50}}
.footer{margin-top:24px;font-size:10px;color:#bbb;text-align:right;border-top:1px solid #eee;padding-top:8px}
</style></head><body>
  <div class="header-bar"><div class="system-name">GlobalOffice</div><div class="header-date">${now}</div></div>
  <div class="report-title">Cadastro Geral — Extrato Resumido</div>
  <div class="report-count">Total: ${pessoas.length} registro(s) · Gerado em ${now}</div>
  <table><thead><tr>
    <th>Nome / Razão Social</th><th>CPF / CNPJ</th><th>Telefone</th><th>Celular</th><th>UF</th><th>Sexo</th>
  </tr></thead><tbody>${linhas}</tbody></table>
  <div class="footer">GlobalOffice · Gerado em ${now}</div>
</body></html>`;
  };

  const buildEtiquetasHtml = (pessoas: Pessoa[], modelo: string) => {
    const layout = LABEL_LAYOUTS[modelo];

    const enderecoLinha = (p: Pessoa) => {
      const rua = [p.endereco, p.numero].filter(Boolean).join(', ');
      const compl = p.complemento ? ` - ${p.complemento}` : '';
      return `${rua}${compl}` || '—';
    };
    const cidadeLinha = (p: Pessoa) =>
      [p.bairro, [p.cidade, p.uf].filter(Boolean).join('/')].filter(Boolean).join(' - ') || '—';

    const labelHtml = (p: Pessoa) => `
      <div class="etiqueta">
        <div class="nome">${p.nome}</div>
        <div class="linha">${enderecoLinha(p)}</div>
        <div class="linha">${cidadeLinha(p)}</div>
        <div class="linha">${p.cep ? `CEP ${p.cep}` : ''}</div>
      </div>`;

    const baseCss = `
*{box-sizing:border-box;margin:0;padding:0}
html{background-color:#fff;color-scheme:light}
body{font-family:Arial,sans-serif;background-color:#fff}
.etiqueta{width:${layout.widthMm}mm;height:${layout.heightMm}mm;padding:3mm;overflow:hidden;display:flex;flex-direction:column;justify-content:center;border:1px dotted #ccc}
.nome{font-size:10pt;font-weight:700;color:#111;margin-bottom:1mm}
.linha{font-size:8.5pt;color:#333;line-height:1.25}
@media print{.etiqueta{border:none}}
`;

    if (layout.continuous) {
      const corpo = pessoas.map(labelHtml).join('');
      return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"/><title>Etiquetas</title>
<style>${baseCss}
@page{size:${layout.widthMm}mm ${layout.heightMm}mm;margin:0}
.etiqueta{page-break-after:always}
</style></head><body>${corpo}</body></html>`;
    }

    const porPagina = layout.cols * layout.rows;
    const paginas: Pessoa[][] = [];
    for (let i = 0; i < pessoas.length; i += porPagina) {
      paginas.push(pessoas.slice(i, i + porPagina));
    }

    const paginasHtml = paginas.map((pagina) => `
      <div class="pagina">
        ${pagina.map(labelHtml).join('')}
      </div>`).join('');

    return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"/><title>Etiquetas</title>
<style>${baseCss}
@page{size:${layout.pageWidthMm}mm ${layout.pageHeightMm}mm;margin:0}
.pagina{width:${layout.pageWidthMm}mm;height:${layout.pageHeightMm}mm;display:grid;grid-template-columns:repeat(${layout.cols}, ${layout.widthMm}mm);grid-template-rows:repeat(${layout.rows}, ${layout.heightMm}mm);justify-content:center;align-content:center;page-break-after:always}
.pagina:last-child{page-break-after:auto}
</style></head><body>${paginasHtml}</body></html>`;
  };

  const handlePrint = async () => {
    if (items.length === 0) return;
    setPrintLoading(true);
    try {
      const now = new Date().toLocaleString('pt-BR');

      if (opcaoRelatorio === 'extrato_resumido') {
        setPreviewModal({ open: true, html: buildResumoHtml(items, now) });
        return;
      }

      if (opcaoRelatorio === 'etiquetas') {
        if (!modeloEtiqueta) {
          showToast('error', 'Selecione o modelo da etiqueta antes de imprimir.');
          return;
        }
        setPreviewModal({ open: true, html: buildEtiquetasHtml(items, modeloEtiqueta) });
        return;
      }

      // Busca dados completos + contatos de cada pessoa em paralelo
      const detalhes = await Promise.all(
        items.map(async (item) => {
          const [pessoaRes, contatosRes] = await Promise.all([
            api.get(`/v1/pessoas/${item.id}`),
            api.get(`/v1/pessoas/${item.id}/contatos`),
          ]);
          const pessoa = pessoaRes.data?.data ?? pessoaRes.data;
          const contatos = Array.isArray(contatosRes.data) ? contatosRes.data : contatosRes.data?.data ?? [];
          return { pessoa, contatos };
        })
      );

      const corpos = detalhes.map(({ pessoa, contatos }, i) =>
        buildPessoaHtml(pessoa, contatos, now, i === 0)
      ).join('');

      const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"/><title>Relatório de Cadastro</title>
<style>
*{box-sizing:border-box;margin:0;padding:0}
html{background-color:#fff;color-scheme:light}
body{font-family:Arial,sans-serif;font-size:12px;color:#222;padding:28px;background-color:#fff}
.page-break{page-break-before:always;padding-top:28px}
.header-bar{display:flex;justify-content:space-between;align-items:center;margin-bottom:20px;padding-bottom:12px;border-bottom:2px solid ${cor.brand600}}
.system-name{font-size:22px;font-weight:800;color:${cor.brand600};letter-spacing:-0.5px}
.header-date{font-size:10px;color:#888}
h1{font-size:17px;color:#111;margin-bottom:3px}.subtitle{font-size:11px;color:#888;margin-bottom:12px}
.tipos{margin-bottom:14px}.badge{display:inline-block;background:${cor.brand100};color:${cor.brand800};border-radius:9999px;padding:2px 9px;font-size:10px;font-weight:700;margin-right:4px}
h2{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:#555;border-bottom:1px solid #ddd;padding-bottom:4px;margin:18px 0 10px}
.grid{display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px 16px;margin-bottom:4px}
.field label{font-size:9px;font-weight:700;text-transform:uppercase;color:#999;display:block;margin-bottom:2px}.field span{font-size:12px;color:#222}
table{width:100%;border-collapse:collapse;margin-top:6px;font-size:11px}th{background:${cor.gray100};text-align:left;padding:5px 8px;font-size:9px;text-transform:uppercase;color:#666;border:1px solid #ddd}
td{padding:5px 8px;border:1px solid ${cor.gray200}}tr:nth-child(even) td{background:${cor.gray50}}
.empty{color:#aaa;font-style:italic;font-size:11px;margin-top:6px}
.footer{margin-top:28px;font-size:10px;color:#bbb;text-align:right;border-top:1px solid #eee;padding-top:8px}
</style></head><body>${corpos}</body></html>`;

      setPreviewModal({ open: true, html });
    } finally {
      setPrintLoading(false);
    }
  };

  const handleImprimirDaPrevia = () => {
    previewIframeRef.current?.contentWindow?.print();
  };

  const radioRow = (
    field: "tipoPessoa" | "sexo",
    options: [string, string][]
  ) => (
    <div className="flex flex-wrap gap-4">
      {options.map(([val, lbl]) => (
        <label key={val} className="flex items-center gap-1.5 cursor-pointer">
          <input
            type="radio"
            name={field}
            value={val}
            checked={filtros[field] === val}
            onChange={setF(field)}
            className="w-3.5 h-3.5 text-brand-600"
          />
          <span className="text-sm text-gray-700 dark:text-gray-300">{lbl}</span>
        </label>
      ))}
    </div>
  );

  return (
    <div>
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">
            Cadastro de Pessoas — Consultas e Listagem
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {total} registro{total !== 1 ? "s" : ""} encontrado{total !== 1 ? "s" : ""}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={handleClear}
            className="flex items-center gap-2 px-4 py-2 border border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700 rounded-xl transition text-sm font-medium"
          >
            <Eraser size={15} /> Apagar filtro
          </button>
          <button
            onClick={handlePrint}
            disabled={items.length === 0 || printLoading}
            title={items.length === 0 ? "Filtre os registros antes de imprimir" : "Imprimir relatório de cadastro"}
            className="flex items-center gap-2 px-4 py-2 border border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed rounded-xl transition text-sm font-medium"
          >
            {printLoading ? <Loader2 size={15} className="animate-spin" /> : <Printer size={15} />}
            {printLoading ? 'Gerando...' : 'Imprimir'}
          </button>
        </div>
      </div>

      {/* Filters Panel */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-5 mb-5">
        <div className="space-y-4">

          {/* Linha 1: Nome, Mês de Nascimento, Vendedor */}
          <div className="flex flex-wrap gap-4">
            {/* Nome/Razão Social com autocomplete */}
            <div className="relative w-72" ref={inputRef}>
              <label htmlFor="consulta-pessoas-nome-razao-social" className={labelCls}>Nome / Razão Social</label>
              <input id="consulta-pessoas-nome-razao-social"
                value={filtros.nome}
                onChange={handleNomeChange}
                onBlur={() => setTimeout(() => setShowSugestoes(false), 150)}
                onFocus={() => sugestoes.length > 0 && setShowSugestoes(true)}
                placeholder="Buscar por nome..."
                className={inputCls}
                autoComplete="off"
              />
              {showSugestoes && (
                <ul className="absolute z-20 left-0 right-0 mt-1 bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl shadow-lg overflow-hidden">
                  {sugestoes.map((s, i) => (
                    <li
                      key={i}
                      onMouseDown={() => selecionarSugestao(s)}
                      className="px-3 py-2 text-sm text-gray-700 dark:text-gray-200 hover:bg-blue-50 dark:hover:bg-gray-600 cursor-pointer"
                    >
                      {s}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Mês de Nascimento */}
            <div className="w-48">
              <label htmlFor="consulta-pessoas-mes-de-nascimento" className={labelCls}>Mês de Nascimento</label>
              <select id="consulta-pessoas-mes-de-nascimento" value={filtros.nascimentoMes} onChange={setF("nascimentoMes")} className={inputCls}>
                <option value="">Todos os meses</option>
                {MESES.map((m, i) => (
                  <option key={i} value={String(i + 1).padStart(2, "0")}>{m}</option>
                ))}
              </select>
            </div>

            {/* Vendedor */}
            <div ref={vendedorRef} className="relative w-64">
              <label className={labelCls}>Vendedor</label>
              <div className="relative">
                <input
                  value={filtros.vendedorNome}
                  onChange={(e) => { setFiltros((prev) => ({ ...prev, vendedorNome: e.target.value })); setVendedorDropdown(true); }}
                  onFocus={() => vendedorSugestoes.length > 0 && setVendedorDropdown(true)}
                  placeholder="Nome do vendedor"
                  className={inputCls}
                  autoComplete="off"
                />
                {filtros.vendedorNome && (
                  <button aria-label="Fechar"
                    type="button"
                    onClick={() => setFiltros((prev) => ({ ...prev, vendedorNome: "" }))}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>
              {vendedorDropdown && vendedorSugestoes.length > 0 && (
                <ul className="absolute z-20 left-0 right-0 mt-1 bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl shadow-lg overflow-hidden">
                  {vendedorSugestoes.map((v) => (
                    <li
                      key={v.id}
                      onMouseDown={() => { skipVendedorSearchRef.current = true; setFiltros((prev) => ({ ...prev, vendedorNome: v.nome })); setVendedorSugestoes([]); setVendedorDropdown(false); }}
                      className="px-3 py-2 text-sm text-gray-700 dark:text-gray-200 hover:bg-blue-50 dark:hover:bg-gray-600 cursor-pointer"
                    >
                      {v.nome}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Grupos de Clientes */}
            <div className="relative w-64">
              <label className={labelCls}>Grupos de Clientes</label>
              <div className="relative">
                <select value={filtros.grupoId} onChange={setF("grupoId")} className={`${inputCls} appearance-none`}>
                  <option value="">Todos os grupos</option>
                  {grupos.map((g) => (
                    <option key={g.id} value={String(g.id)}>{g.descricao}</option>
                  ))}
                </select>
                <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
              </div>
            </div>
          </div>

          {/* Linha 2: Cidade, Bairro, UF (estreito), Profissão */}
          <div className="flex flex-wrap gap-4">
            <div className="w-56">
              <label htmlFor="consulta-pessoas-cidade" className={labelCls}>Cidade</label>
              <input id="consulta-pessoas-cidade" value={filtros.cidade} onChange={setF("cidade")} placeholder="Cidade" className={inputCls} />
            </div>
            <div className="w-56">
              <label htmlFor="consulta-pessoas-bairro" className={labelCls}>Bairro</label>
              <input id="consulta-pessoas-bairro" value={filtros.bairro} onChange={setF("bairro")} placeholder="Bairro" className={inputCls} />
            </div>
            <div className="w-20">
              <label htmlFor="consulta-pessoas-uf" className={labelCls}>UF</label>
              <input id="consulta-pessoas-uf" value={filtros.uf} onChange={setF("uf")} placeholder="UF" maxLength={2} className={inputCls} />
            </div>
            <div className="relative w-56">
              <label className={labelCls}>Profissão</label>
              <div className="relative">
                <select value={filtros.profissao} onChange={setF("profissao")} className={`${inputCls} appearance-none`}>
                  <option value="">-- Selecione --</option>
                  {profissoes.map((p) => (
                    <option key={p.id} value={p.descricao}>{p.descricao}</option>
                  ))}
                </select>
                <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
              </div>
            </div>
          </div>

          {/* Linha 3: Tipo de Pessoa, Sexo */}
          <div className="flex flex-wrap gap-8">
            <div>
              <label className={labelCls}>
                Tipo de Pessoa
              </label>
              {radioRow("tipoPessoa", [["todos", "Todos"], ["pf", "PF"], ["pj", "PJ"]])}
            </div>

            <div>
              <label className={labelCls}>
                Sexo
              </label>
              {radioRow("sexo", [["todos", "Todos"], ["feminino", "Feminino"], ["masculino", "Masculino"]])}
            </div>
          </div>

          {/* Opções de relatório */}
          <div className="mt-6 pt-6 border-t border-gray-100 dark:border-gray-700">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Opções de relatório</p>
            <div className="flex flex-wrap items-end gap-6">
              <div className="flex flex-wrap gap-4">
                {[
                  ["relacao_cadastral", "Relação cadastral"],
                  ["extrato_resumido", "Extrato resumido"],
                  ["movimentacao_cadastral", "Movimentação cadastral"],
                  ["etiquetas", "Etiquetas de endereçamento"],
                ].map(([val, lbl]) => (
                  <label key={val} className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="opcaoRelatorio"
                      value={val}
                      checked={opcaoRelatorio === val}
                      onChange={() => setOpcaoRelatorio(val)}
                      className="w-3.5 h-3.5 text-brand-600"
                    />
                    <span className="text-sm text-gray-700 dark:text-gray-300">{lbl}</span>
                  </label>
                ))}
              </div>
              {opcaoRelatorio === "etiquetas" && (
                <div className="flex items-center gap-2">
                  <label htmlFor="consulta-pessoas-modelo-da-etiqueta" className={`${labelCls} mb-0 whitespace-nowrap`}>Modelo da etiqueta</label>
                  <select id="consulta-pessoas-modelo-da-etiqueta" value={modeloEtiqueta} onChange={(e) => setModeloEtiqueta(e.target.value)} className={`${inputCls} w-72`}>
                    <option value="">-- Selecionar --</option>
                    {MODELOS_ETIQUETA_PIMACO.map((modelo) => (
                      <option key={modelo} value={modelo}>{modelo}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </div>
        </div>

      </div>

      {/* Busca */}
      <div className="relative mb-5">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input
          type="text"
          placeholder="Pesquisar por nome, CPF/CNPJ, cidade ou e-mail..."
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

      {/* Results */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
        {loading ? (
          <EsqueletoTabela colunas={3} />
        ) : erroCarga ? (
          <ErroCarregamento aoTentarDeNovo={() => handleFilter()} />
        ) : items.length === 0 ? (
          <ListaVazia icone={<Users size={36} strokeWidth={1.5} />} titulo="Nenhuma pessoa encontrada" descricao={"Tente ajustar os filtros de busca"} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  {([["Nome / Razão Social", "nome"], ["CPF / CNPJ", "cpfCnpj"], ["Cidade", "cidade"], ["UF", "uf"], ["Telefone", "telefone"], ["Celular", "celular"], ["eMail", "email"], ["Opção", null], ["Id", null]] as [string, string | null][]).map(([h, campo]) => (
                    <ThOrdenavel key={h} ordem={ordem} campo={campo} className={h === "Id" ? thIdCls : "px-3 py-4 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider"}>
                      {h}
                    </ThOrdenavel>
                  ))}
                  <th className="px-3 py-4 text-center text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {paginatedItems.map((item) => (
                  <tr key={item.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/50 transition">
                    <td className="px-4 py-3 text-sm font-medium text-gray-800 dark:text-white">{item.nome}</td>
                    <td className="px-4 py-3 text-sm text-gray-500 dark:text-gray-400">{item.cpfCnpj || "—"}</td>
                    <td className="px-4 py-3 text-sm text-gray-500 dark:text-gray-400">{item.cidade || "—"}</td>
                    <td className="px-4 py-3 text-sm text-gray-500 dark:text-gray-400">{item.uf || "—"}</td>
                    <td className="px-4 py-3 text-sm text-gray-500 dark:text-gray-400">{item.telefone || "—"}</td>
                    <td className="px-4 py-3 text-sm text-gray-500 dark:text-gray-400">{item.celular || "—"}</td>
                    <td className="px-4 py-3 text-sm text-gray-500 dark:text-gray-400">{item.email || "—"}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {BADGES_CONFIG.filter(b => item[b.key]).length === 0
                          ? <span className="text-sm text-gray-400">—</span>
                          : BADGES_CONFIG.filter(b => item[b.key]).map(b => (
                            <span key={b.key} title={b.title} className={`inline-flex items-center justify-center min-w-[22px] h-[22px] px-1 rounded-full text-2xs font-bold ${b.color}`}>
                              {b.label}
                            </span>
                          ))
                        }
                      </div>
                    </td>
                    <td className={tdIdCls}><IdBadge id={item.id} /></td>
                    <td className="px-3 py-3 text-center">
                      <button
                        onClick={() => abrirDetalhe(item.id)}
                        title="Visualizar"
                        className="p-1.5 text-gray-400 hover:text-brand-600 hover:bg-brand-50 dark:hover:bg-brand-900/20 rounded-lg transition"
                      >
                        <Eye size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination page={page} totalPages={totalPages} total={total} pageSize={pageSize} onPageChange={setPage} />
          </div>
        )}
      </div>

      {/* Detalhe da pessoa */}
      {detalhe && (
        <Janela aoFechar={() => setDetalhe(null)} className="fixed inset-0 bg-black/50 z-janela flex items-start justify-center pt-8 px-4 pb-4 overflow-y-auto">
          <div className="bg-white dark:bg-gray-800 rounded-2xl w-full max-w-2xl shadow-xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-gray-700">
              <h2 className="text-lg font-semibold text-gray-800 dark:text-white">
                {detalheLoading ? "Carregando..." : (detalhe.nome as string) || "Detalhes"}
              </h2>
              <button aria-label="Fechar" onClick={() => setDetalhe(null)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition">
                <X size={20} />
              </button>
            </div>
            {detalheLoading ? (
              <EsqueletoFormulario campos={8} />
            ) : (
              <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
                <div><span className={labelCls}>Nome / Razão Social</span><p className="text-sm text-gray-700 dark:text-gray-300 mt-0.5">{(detalhe.nome as string) || "—"}</p></div>
                <div><span className={labelCls}>CPF / CNPJ</span><p className="text-sm text-gray-700 dark:text-gray-300 mt-0.5">{(detalhe.cpfCnpj as string) || "—"}</p></div>
                <div><span className={labelCls}>Email</span><p className="text-sm text-gray-700 dark:text-gray-300 mt-0.5">{(detalhe.email as string) || "—"}</p></div>
                <div><span className={labelCls}>Telefone</span><p className="text-sm text-gray-700 dark:text-gray-300 mt-0.5">{(detalhe.telefone as string) || "—"}</p></div>
                <div><span className={labelCls}>Celular</span><p className="text-sm text-gray-700 dark:text-gray-300 mt-0.5">{(detalhe.celular as string) || "—"}</p></div>
                <div><span className={labelCls}>Profissão</span><p className="text-sm text-gray-700 dark:text-gray-300 mt-0.5">{(detalhe.profissao as string) || "—"}</p></div>
                <div><span className={labelCls}>Endereço</span><p className="text-sm text-gray-700 dark:text-gray-300 mt-0.5">{[detalhe.endereco, detalhe.numero].filter(Boolean).join(", ") || "—"}</p></div>
                <div><span className={labelCls}>Bairro</span><p className="text-sm text-gray-700 dark:text-gray-300 mt-0.5">{(detalhe.bairro as string) || "—"}</p></div>
                <div><span className={labelCls}>Cidade</span><p className="text-sm text-gray-700 dark:text-gray-300 mt-0.5">{(detalhe.cidade as string) || "—"}</p></div>
                <div><span className={labelCls}>UF</span><p className="text-sm text-gray-700 dark:text-gray-300 mt-0.5">{(detalhe.uf as string) || "—"}</p></div>
                <div className="sm:col-span-2">
                  <span className={labelCls}>Opção</span>
                  <div className="flex flex-wrap gap-1 mt-0.5">
                    {BADGES_CONFIG.filter(b => (detalhe as Record<string, unknown>)[b.key]).length === 0
                      ? <span className="text-sm text-gray-400">—</span>
                      : BADGES_CONFIG.filter(b => (detalhe as Record<string, unknown>)[b.key]).map(b => (
                        <span key={b.key} title={b.title} className={`inline-flex items-center justify-center min-w-[22px] h-[22px] px-1 rounded-full text-2xs font-bold ${b.color}`}>
                          {b.label}
                        </span>
                      ))
                    }
                  </div>
                </div>
              </div>
            )}
            <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-100 dark:border-gray-700">
              <button onClick={() => setDetalhe(null)} className="flex items-center gap-2 px-4 py-2 border border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700 transition text-sm font-medium">
                Fechar
              </button>
            </div>
          </div>
        </Janela>
      )}

      {previewModal.open && (
        <Janela aoFechar={() => setPreviewModal({ open: false, html: "" })} className="fixed inset-0 bg-black/50 z-janela flex items-center justify-center px-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-4xl flex flex-col" style={{ height: "90vh" }}>
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-gray-700 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-brand-100 dark:bg-brand-900/30 flex items-center justify-center text-brand-600">
                  <FileText size={18} />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-gray-800 dark:text-white">Prévia do Relatório</h2>
                  <p className="text-xs text-gray-500">{items.length} registro(s)</p>
                </div>
              </div>
              <button aria-label="Fechar" onClick={() => setPreviewModal({ open: false, html: "" })} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 overflow-hidden bg-gray-100 dark:bg-gray-900">
              <iframe
                ref={previewIframeRef}
                srcDoc={htmlSeguro(previewModal.html)}
                className="w-full h-full border-0"
                title="Prévia do relatório"
              />
            </div>

            <div className="flex items-center justify-between px-6 py-4 border-t border-gray-100 dark:border-gray-700 shrink-0">
              <p className="text-xs text-gray-400">Clique em "Imprimir" para imprimir ou salvar como PDF</p>
              <div className="flex gap-2">
                <button onClick={() => setPreviewModal({ open: false, html: "" })} className="px-4 py-2 text-sm text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 border border-gray-200 dark:border-gray-600 rounded-xl">
                  Fechar
                </button>
                <button onClick={handleImprimirDaPrevia} className="flex items-center gap-2 px-4 py-2 text-sm bg-brand-600 hover:bg-brand-700 text-white rounded-xl font-medium">
                  <Printer size={15} /> Imprimir / Salvar PDF
                </button>
              </div>
            </div>
          </div>
        </Janela>
      )}
    </div>
  );
};

export default ConsultaPessoasPage;
