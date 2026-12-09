/*
 * ConsultaPessoasPage — consulta e listagem de pessoas (somente leitura)
 * Rota: /cadastros/consulta-pessoas
 * Filtros: Nome/Razão Social (autocomplete), Mês Nascimento, Cidade, Bairro, UF,
 *          Grupos de Clientes, Tipo de Pessoa, Sexo
 */

import React, { useState, useCallback, useEffect, useRef } from "react";
import { Search, Loader2, Users, X, Printer, ChevronDown } from "lucide-react";
import { inputCls, labelCls, thIdCls, tdIdCls } from '../../../styles/form';
import { IdBadge } from '../../../components/common/IdBadge';
import { Pagination } from '../../../components/common/Pagination';
import { usePagination } from '../../../hooks/usePagination';
import { api } from '../../../services/api';

interface Pessoa {
  id: number | string;
  nome: string;
  cpfCnpj?: string;
  cidade?: string;
  uf?: string;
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
  cidade: string;
  bairro: string;
  uf: string;
  grupoId: string;
  tipoPessoa: "todos" | "pf" | "pj";
  sexo: "todos" | "feminino" | "masculino";
}

const emptyFiltros: Filtros = {
  nome: "",
  nascimentoMes: "",
  cidade: "",
  bairro: "",
  uf: "",
  grupoId: "",
  tipoPessoa: "todos",
  sexo: "todos",
};

const MESES = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];

const ConsultaPessoasPage: React.FC = () => {
  const [filtros, setFiltros] = useState<Filtros>(emptyFiltros);
  const [items, setItems] = useState<Pessoa[]>([]);
  const { page, setPage, totalPages, paginatedItems, total, pageSize } = usePagination(items);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [grupos, setGrupos] = useState<GrupoOption[]>([]);
  const [printLoading, setPrintLoading] = useState(false);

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

  const handleFilter = useCallback(async () => {
    setLoading(true);
    setSearched(true);
    setShowSugestoes(false);
    try {
      const params = new URLSearchParams();
      Object.entries(filtros).forEach(([k, v]) => {
        if (v && v !== "todos") params.set(k, v);
      });
      const res = await api.get(`/v1/pessoas?${params}`);
      setItems(Array.isArray(res.data) ? res.data : res.data?.data ?? []);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [filtros]);

  // Mantém referências sempre atualizadas para evitar stale closures
  useEffect(() => { filterFnRef.current = handleFilter; }, [handleFilter]);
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

  const handlePrint = async () => {
    if (items.length === 0) return;
    setPrintLoading(true);
    try {
      const now = new Date().toLocaleString('pt-BR');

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
body{font-family:Arial,sans-serif;font-size:12px;color:#222;padding:28px}
.page-break{page-break-before:always;padding-top:28px}
.header-bar{display:flex;justify-content:space-between;align-items:center;margin-bottom:20px;padding-bottom:12px;border-bottom:2px solid #1a56db}
.system-name{font-size:22px;font-weight:800;color:#1a56db;letter-spacing:-0.5px}
.header-date{font-size:10px;color:#888}
h1{font-size:17px;color:#111;margin-bottom:3px}.subtitle{font-size:11px;color:#888;margin-bottom:12px}
.tipos{margin-bottom:14px}.badge{display:inline-block;background:#e0e7ff;color:#3730a3;border-radius:9999px;padding:2px 9px;font-size:10px;font-weight:700;margin-right:4px}
h2{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:#555;border-bottom:1px solid #ddd;padding-bottom:4px;margin:18px 0 10px}
.grid{display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px 16px;margin-bottom:4px}
.field label{font-size:9px;font-weight:700;text-transform:uppercase;color:#999;display:block;margin-bottom:2px}.field span{font-size:12px;color:#222}
table{width:100%;border-collapse:collapse;margin-top:6px;font-size:11px}th{background:#f3f4f6;text-align:left;padding:5px 8px;font-size:9px;text-transform:uppercase;color:#666;border:1px solid #ddd}
td{padding:5px 8px;border:1px solid #e5e7eb}tr:nth-child(even) td{background:#fafafa}
.empty{color:#aaa;font-style:italic;font-size:11px;margin-top:6px}
.footer{margin-top:28px;font-size:10px;color:#bbb;text-align:right;border-top:1px solid #eee;padding-top:8px}
</style></head><body>${corpos}</body></html>`;

      const iframe = document.createElement('iframe');
      iframe.style.position = 'fixed';
      iframe.style.top = '-9999px';
      iframe.style.left = '-9999px';
      iframe.style.width = '210mm';
      iframe.style.height = '297mm';
      document.body.appendChild(iframe);
      const iDoc = iframe.contentWindow!.document;
      iDoc.open();
      iDoc.write(html);
      iDoc.close();
      setTimeout(() => {
        iframe.contentWindow!.focus();
        iframe.contentWindow!.print();
        setTimeout(() => document.body.removeChild(iframe), 2000);
      }, 300);
    } finally {
      setPrintLoading(false);
    }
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
      <div className="mb-6">
        <h1 className="text-xl font-bold text-gray-800 dark:text-white">
          Cadastro de Pessoas — Consultas e Listagem
        </h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
          Consulte pessoas cadastradas utilizando os filtros abaixo
        </p>
      </div>

      {/* Filters Panel */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-5 mb-5">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">

          {/* Nome/Razão Social com autocomplete */}
          <div className="relative" ref={inputRef}>
            <label className={labelCls}>Nome / Razão Social</label>
            <input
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
          <div>
            <label className={labelCls}>Mês de Nascimento</label>
            <select value={filtros.nascimentoMes} onChange={setF("nascimentoMes")} className={inputCls}>
              <option value="">Todos os meses</option>
              {MESES.map((m, i) => (
                <option key={i} value={String(i + 1).padStart(2, "0")}>{m}</option>
              ))}
            </select>
          </div>

          {/* Cidade */}
          <div>
            <label className={labelCls}>Cidade</label>
            <input value={filtros.cidade} onChange={setF("cidade")} placeholder="Cidade" className={inputCls} />
          </div>

          {/* Bairro */}
          <div>
            <label className={labelCls}>Bairro</label>
            <input value={filtros.bairro} onChange={setF("bairro")} placeholder="Bairro" className={inputCls} />
          </div>

          {/* UF */}
          <div>
            <label className={labelCls}>UF</label>
            <input value={filtros.uf} onChange={setF("uf")} placeholder="UF" maxLength={2} className={inputCls} />
          </div>

          {/* Grupos de Clientes */}
          <div>
            <label className={labelCls}>Grupos de Clientes</label>
            <div className="relative">
              <select value={filtros.grupoId} onChange={setF("grupoId")} className={inputCls}>
                <option value="">Todos os grupos</option>
                {grupos.map((g) => (
                  <option key={g.id} value={String(g.id)}>{g.descricao}</option>
                ))}
              </select>
              <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
            </div>
          </div>

          {/* Tipo de Pessoa */}
          <div>
            <label className={labelCls}>
              Tipo de Pessoa
            </label>
            {radioRow("tipoPessoa", [["todos", "Todos"], ["pf", "PF"], ["pj", "PJ"]])}
          </div>

          {/* Sexo */}
          <div>
            <label className={labelCls}>
              Sexo
            </label>
            {radioRow("sexo", [["todos", "Todos"], ["feminino", "Feminino"], ["masculino", "Masculino"]])}
          </div>
        </div>

        <div className="flex gap-3 mt-5 pt-4 border-t border-gray-100 dark:border-gray-700">
          <button
            onClick={handleFilter}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2.5 bg-brand-600 hover:bg-brand-700 disabled:bg-brand-400 text-white rounded-xl transition text-sm font-medium"
          >
            {loading ? <Loader2 size={15} className="animate-spin" /> : <Search size={15} />}
            Filtrar
          </button>
          <button
            onClick={handleClear}
            className="flex items-center gap-2 px-4 py-2.5 border border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700 rounded-xl transition text-sm font-medium"
          >
            <X size={15} />
            Apagar filtro
          </button>
          <button
            onClick={handlePrint}
            disabled={items.length === 0 || printLoading}
            title={items.length === 0 ? "Filtre os registros antes de imprimir" : "Imprimir relatório de cadastro"}
            className="flex items-center gap-2 px-4 py-2.5 border border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed rounded-xl transition text-sm font-medium ml-auto"
          >
            {printLoading ? <Loader2 size={15} className="animate-spin" /> : <Printer size={15} />}
            {printLoading ? 'Gerando...' : 'Imprimir'}
          </button>
        </div>
      </div>

      {/* Results */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="animate-spin text-gray-400" size={32} />
          </div>
        ) : !searched ? (
          <div className="flex flex-col items-center justify-center py-16 text-gray-400 dark:text-gray-600">
            <Search size={48} className="mb-4" />
            <p className="text-lg font-medium">Use os filtros acima para buscar</p>
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-gray-400 dark:text-gray-600">
            <Users size={48} className="mb-4" />
            <p className="text-lg font-medium">Nenhuma pessoa encontrada</p>
            <p className="text-sm mt-1">Tente ajustar os filtros de busca</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <p className="px-6 py-3 text-sm text-gray-500 dark:text-gray-400 border-b border-gray-100 dark:border-gray-700">
              {total} resultado(s) encontrado(s)
            </p>
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  {["Nome / Razão Social", "CPF / CNPJ", "Cidade", "UF", "Telefone", "Celular", "eMail", "Opção", "Id"].map((h) => (
                    <th key={h} className={h === "Id" ? thIdCls : "px-3 py-4 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider"}>
                      {h}
                    </th>
                  ))}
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
                            <span key={b.key} title={b.title} className={`inline-flex items-center justify-center min-w-[22px] h-[22px] px-1 rounded-full text-[10px] font-bold ${b.color}`}>
                              {b.label}
                            </span>
                          ))
                        }
                      </div>
                    </td>
                    <td className={tdIdCls}><IdBadge id={item.id} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination page={page} totalPages={totalPages} total={total} pageSize={pageSize} onPageChange={setPage} />
          </div>
        )}
      </div>
    </div>
  );
};

export default ConsultaPessoasPage;
