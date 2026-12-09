/*
 * CadastroBoletosPage — Cadastro e gestão de boletos bancários.
 * Rota: /financeiro/boletos/cadastro
 */

import { useState, useMemo, useEffect, useRef } from "react";
import { Search, X, Plus, Pencil, Eye, Ban, FileText, RefreshCw, ListChecks, Download, Copy, FilterX, Printer, UserPlus, Trash2 } from "lucide-react";
import { api } from "../../../services/api";
import {
  inputCls,
  labelCls,
  btnPrimaryCls,
  btnSecondaryCls,
  iconBtnCls,
  thCls,
  tdCls,
  trRowCls,
  tableCardCls,
  thIdCls,
  tdIdCls,
  thAcoesCls,
  tdAcoesCls,
  modalOverlayCls,
  modalBoxCls,
  modalHeaderCls,
  modalTitleCls,
  modalFooterCls,
  textareaCls,
  searchInputCls,
  maskCurrency,
  fmtDate,
} from "../../../styles/form";
import { useToast } from "../../../hooks/useToast";
import { usePagination } from "../../../hooks/usePagination";
import { Toast } from "../../../components/common/Toast";
import { Pagination } from "../../../components/common/Pagination";
import { IdBadge } from "../../../components/common/IdBadge";
import { DateInput } from "../../../components/ui/DateInput";

interface Boleto {
  id: string;
  dataEmissao: string;
  cliente: string;
  valor: number;
  vencimento: string;
  opcao: string;
  status: string;
  nota: string;
  rps: string;
}

const MOCK_BOLETOS: Boleto[] = [];

const fmtCurrency = (v: number | null | undefined) =>
  v != null ? `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}` : "—";

const statusBadge = (status: string) => {
  const map: Record<string, string> = {
    Aberto: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300",
    Pago: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
    Cancelado: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300",
  };
  return (
    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${map[status] ?? "bg-gray-100 text-gray-700"}`}>
      {status}
    </span>
  );
};

type Situacao = "Todos" | "Em aberto" | "Quitados" | "Cancelados";
type EmailFiltro = "Não aplica" | "Já enviados" | "Não enviados";
type RelatorioOpcao = "Por Cliente" | "Por Vencimento" | "Por Data de geração";

export default function CadastroBoletosPage() {
  const [boletos] = useState<Boleto[]>(MOCK_BOLETOS);
  const [busca, setBusca] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    escritorio: "", modelo: "", padraoReceitas: "", homologacao: false,
    cliente: "", itemVenda: "", valor: "", vencimento: "", repeticao: "0",
    instrucoes: "", enviarEmail: false, permiteReplicagem: false, emailAlternativo: "",
  });

  // Filtros
  const [filtCliente, setFiltCliente] = useState("");
  const [filtEscritorio, setFiltEscritorio] = useState("");
  const [filtModelo, setFiltModelo] = useState("");
  const [vencDe, setVencDe] = useState("");
  const [vencAte, setVencAte] = useState("");
  const [geradoDe, setGeradoDe] = useState("");
  const [geradoAte, setGeradoAte] = useState("");
  const [situacao, setSituacao] = useState<Situacao>("Todos");
  const [emailFiltro, setEmailFiltro] = useState<EmailFiltro>("Não aplica");
  const [relatorio, setRelatorio] = useState<RelatorioOpcao>("Por Cliente");

  // Escritórios
  const [escritorios, setEscritorios] = useState<{ id: number; nome: string }[]>([]);
  useEffect(() => {
    api.get("/v1/escritorios").then((res) => {
      const lista = Array.isArray(res.data) ? res.data : (res.data?.data ?? []);
      setEscritorios(lista.map((e: any) => ({ id: e.id, nome: e.escritorio ?? e.nome ?? "" })));
    }).catch(() => {});
  }, []);

  // Modelos de boleto (formas de pagamento com modeloBoleto)
  const [modelos, setModelos] = useState<{ id: number; descricao: string }[]>([]);
  useEffect(() => {
    api.get("/v1/cadastros/formas-pagamento").then((res) => {
      const lista = Array.isArray(res.data) ? res.data : (res.data?.data ?? []);
      setModelos(lista.filter((f: any) => f.modeloBoleto).map((f: any) => ({ id: f.id, descricao: f.descricao })));
    }).catch(() => {});
  }, []);

  // Autocomplete cliente no modal
  const [modalClienteSugestoes, setModalClienteSugestoes] = useState<{ id: number; nome: string }[]>([]);
  const [modalClienteDropdown, setModalClienteDropdown] = useState(false);
  const modalClienteRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const q = form.cliente.trim();
    if (q.length < 2) { setModalClienteSugestoes([]); setModalClienteDropdown(false); return; }
    const timer = setTimeout(async () => {
      try {
        const res = await api.get("/v1/pessoas", { params: { nome: q, limit: 10, tipoCliente: 'true' } });
        const lista = Array.isArray(res.data) ? res.data : (res.data?.data ?? []);
        setModalClienteSugestoes(lista.map((p: any) => ({ id: p.id, nome: p.nome })));
        setModalClienteDropdown(true);
      } catch { setModalClienteSugestoes([]); }
    }, 300);
    return () => clearTimeout(timer);
  }, [form.cliente]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (modalClienteRef.current && !modalClienteRef.current.contains(e.target as Node)) {
        setModalClienteDropdown(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // Autocomplete item da venda (serviços) no modal
  const [todosServicos, setTodosServicos] = useState<{ id: number; codigo: string | null; descricao: string }[]>([]);
  const [itemVendaSugestoes, setItemVendaSugestoes] = useState<{ id: number; codigo: string | null; descricao: string }[]>([]);
  const [itemVendaDropdown, setItemVendaDropdown] = useState(false);
  const itemVendaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api.get("/v1/cadastros/servicos").then((res) => {
      const lista = Array.isArray(res.data) ? res.data : (res.data?.data ?? []);
      setTodosServicos(lista.map((s: any) => ({ id: s.id, codigo: s.codigo ?? null, descricao: s.descricao })));
    }).catch(() => {});
  }, []);

  useEffect(() => {
    const q = form.itemVenda.trim().toLowerCase();
    if (q.length < 2) { setItemVendaSugestoes([]); setItemVendaDropdown(false); return; }
    const filtrados = todosServicos.filter((s) =>
      (s.codigo && s.codigo.toLowerCase().includes(q)) || s.descricao.toLowerCase().includes(q)
    ).slice(0, 10);
    setItemVendaSugestoes(filtrados);
    setItemVendaDropdown(filtrados.length > 0);
  }, [form.itemVenda, todosServicos]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (itemVendaRef.current && !itemVendaRef.current.contains(e.target as Node)) {
        setItemVendaDropdown(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // Modal seletor de Instruções Padronizadas
  const [instrucaoPickerOpen, setInstrucaoPickerOpen] = useState(false);
  const [instrucoesPadronizadas, setInstrucoesPadronizadas] = useState<{ id: number; descricao: string }[]>([]);
  const [instrucaoBusca, setInstrucaoBusca] = useState("");

  const handleAbrirInstrucaoPicker = async () => {
    setInstrucaoBusca("");
    setInstrucaoPickerOpen(true);
    if (instrucoesPadronizadas.length === 0) {
      try {
        const res = await api.get("/v1/tabelas/instrucoes-padronizadas");
        const lista = Array.isArray(res.data) ? res.data : (res.data?.data ?? []);
        setInstrucoesPadronizadas(lista.map((i: any) => ({ id: i.id, descricao: i.descricao })));
      } catch { /* mantém lista vazia */ }
    }
  };

  const instrucoesFiltradas = instrucoesPadronizadas.filter((i) =>
    i.descricao.toLowerCase().includes(instrucaoBusca.toLowerCase().trim())
  );

  // Autocomplete cliente
  const [clienteSugestoes, setClienteSugestoes] = useState<{ id: number; nome: string }[]>([]);
  const [clienteDropdownAberto, setClienteDropdownAberto] = useState(false);
  const clienteRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const q = filtCliente.trim();
    if (q.length < 2) { setClienteSugestoes([]); setClienteDropdownAberto(false); return; }
    const timer = setTimeout(async () => {
      try {
        const res = await api.get("/v1/pessoas", { params: { nome: q, limit: 10, tipoCliente: 'true' } });
        const lista = Array.isArray(res.data) ? res.data : (res.data?.data ?? []);
        setClienteSugestoes(lista.map((p: any) => ({ id: p.id, nome: p.nome })));
        setClienteDropdownAberto(true);
      } catch { setClienteSugestoes([]); }
    }, 300);
    return () => clearTimeout(timer);
  }, [filtCliente]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (clienteRef.current && !clienteRef.current.contains(e.target as Node)) {
        setClienteDropdownAberto(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const { toast, showToast } = useToast();

  // Padrões de Receita (para Ações em Massa)
  const [padroesReceita, setPadroesReceita] = useState<{ id: number; titulo: string }[]>([]);
  useEffect(() => {
    api.get("/v1/financeiro/padrao-receitas").then((res) => {
      const lista = Array.isArray(res.data) ? res.data : (res.data?.data ?? []);
      setPadroesReceita(lista.map((p: any) => ({ id: p.id, titulo: p.titulo ?? p.descricao ?? p.nome ?? "" })));
    }).catch(() => {});
  }, []);

  // Modal Ações em Massa
  const [acoesMassaOpen, setAcoesMassaOpen] = useState(false);
  const [acaoSelecionada, setAcaoSelecionada] = useState("");
  const [acaoVencimento, setAcaoVencimento] = useState("");
  const [acaoReajuste, setAcaoReajuste] = useState("");
  const [acaoPadraoReceita, setAcaoPadraoReceita] = useState("");
  const [acaoVolume, setAcaoVolume] = useState<"todos" | "marcados">("todos");

  const ACOES_MASSA = [
    { key: "padrao-receita", label: "Alterar padrão de receita" },
    { key: "vencimento", label: "Alterar vencimento" },
    { key: "cancelar", label: "Cancelar boletos" },
    { key: "email", label: "Enviar por eMail" },
    { key: "whatsapp", label: "Enviar por Whatsapp" },
    { key: "excluir", label: "Excluir boletos" },
    { key: "remessa", label: "Gerar arquivo remessa" },
    { key: "fatura", label: "Gerar fatura" },
    { key: "fatura-sefaz", label: "Gerar fatura e enviar à SEFAZ" },
    { key: "mudar-fatura", label: "Mudar Fatura/Recibo" },
    { key: "quitar", label: "Quitar boletos" },
    { key: "reajustar", label: "Reajustar valores" },
  ];

  const handleAcoesMassaConfirmar = () => {
    showToast("success", "Funcionalidade em desenvolvimento");
    setAcoesMassaOpen(false);
    setAcaoSelecionada(""); setAcaoVencimento(""); setAcaoReajuste(""); setAcaoPadraoReceita(""); setAcaoVolume("todos");
  };

  // Modal Download
  const [downloadOpen, setDownloadOpen] = useState(false);
  const [downloadForm, setDownloadForm] = useState({ geradoDe: "", geradoAte: "", vencDe: "", vencAte: "" });

  const handleDownloadConfirmar = () => {
    showToast("success", "Funcionalidade em desenvolvimento");
    setDownloadOpen(false);
    setDownloadForm({ geradoDe: "", geradoAte: "", vencDe: "", vencAte: "" });
  };

  // Modal Replicar
  const [replicarOpen, setReplicarOpen] = useState(false);
  const [replicarForm, setReplicarForm] = useState({
    periodo: "",
    numRepeticoes: "1",
    valorOperador: "=",
    valorNovo: "",
    incluirCompetencia: false,
    volume: "todos" as "todos" | "marcados",
  });

  const handleReplicarConfirmar = () => {
    showToast("success", "Funcionalidade em desenvolvimento");
    setReplicarOpen(false);
  };

  // Bloqueia rolagem do fundo quando qualquer modal está aberto
  useEffect(() => {
    const anyOpen = modalOpen || replicarOpen || downloadOpen || instrucaoPickerOpen || acoesMassaOpen;
    document.body.style.overflow = anyOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [modalOpen, replicarOpen, downloadOpen, instrucaoPickerOpen, acoesMassaOpen]);

  const handleApagarFiltro = () => {
    setFiltCliente(""); setFiltEscritorio(""); setFiltModelo(""); setClienteSugestoes([]); setClienteDropdownAberto(false);
    setVencDe(""); setVencAte(""); setGeradoDe(""); setGeradoAte("");
    setSituacao("Todos"); setEmailFiltro("Não aplica"); setRelatorio("Por Cliente");
    setBusca("");
  };

  const filtered = useMemo(() => {
    const q = busca.toLowerCase().trim();
    return boletos.filter((b) => {
      if (filtCliente && !b.cliente.toLowerCase().includes(filtCliente.toLowerCase())) return false;
      if (situacao !== "Todos") {
        const map: Record<Situacao, string> = { "Todos": "", "Em aberto": "Aberto", "Quitados": "Pago", "Cancelados": "Cancelado" };
        if (b.status !== map[situacao]) return false;
      }
      if (!q) return true;
      return [b.id, b.cliente, b.status, b.opcao, b.nota, b.rps, fmtDate(b.vencimento), fmtDate(b.dataEmissao)].join(" ").toLowerCase().includes(q);
    });
  }, [boletos, busca, filtCliente, situacao]);

  const { page, setPage, totalPages, paginatedItems, total, pageSize } = usePagination(filtered);

  const handleSave = () => {
    showToast("success", "Funcionalidade em desenvolvimento");
    setModalOpen(false);
  };

  const FORM_VAZIO = {
    escritorio: "", modelo: "", padraoReceitas: "", homologacao: false,
    cliente: "", itemVenda: "", valor: "", vencimento: "", repeticao: "0",
    instrucoes: "", enviarEmail: false, permiteReplicagem: false, emailAlternativo: "",
  };
  const handleCancel = () => {
    setForm(FORM_VAZIO);
    setModalOpen(false);
  };

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="shrink-0">
          <h1 className="text-xl font-semibold text-gray-800 dark:text-white">Boletos</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {total} registro{total !== 1 ? "s" : ""} encontrado{total !== 1 ? "s" : ""}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap justify-end">
          <button className={btnSecondaryCls} onClick={() => showToast("success", "Funcionalidade em desenvolvimento")}>
            <RefreshCw size={13} /> Atualizar Status API
          </button>
          <button className={btnSecondaryCls} onClick={() => setAcoesMassaOpen(true)}>
            <ListChecks size={13} /> Ações em Massa
          </button>
          <button className={btnSecondaryCls} onClick={() => setDownloadOpen(true)}>
            <Download size={13} /> Download
          </button>
          <button className={btnSecondaryCls} onClick={() => setReplicarOpen(true)}>
            <Copy size={13} /> Replicar
          </button>
          <button className={btnSecondaryCls} onClick={handleApagarFiltro}>
            <FilterX size={13} /> Apagar Filtro
          </button>
          <button className={btnSecondaryCls} onClick={() => showToast("success", "Funcionalidade em desenvolvimento")}>
            <Printer size={13} /> Imprimir
          </button>
          <button className={btnPrimaryCls} onClick={() => setModalOpen(true)}>
            <Plus size={15} /> Novo
          </button>
        </div>
      </div>

      {/* Filter panel */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4 space-y-4">
        {/* Row 1: Cliente, Escritório, Modelo */}
        <div className="flex gap-4 items-end">
          <div ref={clienteRef} className="relative flex-1">
            <label className={labelCls}>Cliente</label>
            <input
              type="text"
              className={inputCls}
              placeholder="Pesquisar cliente..."
              value={filtCliente}
              onChange={(e) => { setFiltCliente(e.target.value); setClienteDropdownAberto(true); }}
              onFocus={() => clienteSugestoes.length > 0 && setClienteDropdownAberto(true)}
              autoComplete="off"
            />
            {clienteDropdownAberto && clienteSugestoes.length > 0 && (
              <ul className="absolute z-50 top-full left-0 right-0 mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg shadow-lg max-h-48 overflow-y-auto text-xs">
                {clienteSugestoes.map((c) => (
                  <li
                    key={c.id}
                    className="px-3 py-2 cursor-pointer hover:bg-brand-50 dark:hover:bg-brand-900/20 hover:text-brand-600 dark:hover:text-brand-400 text-gray-700 dark:text-gray-300"
                    onMouseDown={() => { setFiltCliente(c.nome); setClienteDropdownAberto(false); }}
                  >
                    {c.nome}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="flex flex-col shrink-0">
            <label className={labelCls}>Escritório</label>
            <select
              className="px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-brand-500 max-w-[294px] w-[294px]"
              value={filtEscritorio}
              onChange={(e) => setFiltEscritorio(e.target.value)}
            >
              <option value="">-- Selecione --</option>
              {escritorios.map((e) => (
                <option key={e.id} value={String(e.id)}>{e.nome}</option>
              ))}
            </select>
          </div>
          <div className="shrink-0">
            <label className={labelCls}>Modelo</label>
            <select
              className="px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-brand-500 max-w-[294px] w-[294px]"
              value={filtModelo}
              onChange={(e) => setFiltModelo(e.target.value)}
            >
              <option value="">-- Selecione --</option>
              {modelos.map((m) => (
                <option key={m.id} value={String(m.id)}>{m.descricao}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Row 2: Vencimento entre, Gerados entre */}
        <div className="grid grid-cols-3 gap-4">
          <div>
            <label className={`${labelCls} block mb-2`}>Vencimento entre</label>
            <div className="flex items-center gap-2">
              <DateInput value={vencDe} onChange={(e) => setVencDe(e.target.value)} />
              <span className="text-xs text-gray-400">e</span>
              <DateInput value={vencAte} onChange={(e) => setVencAte(e.target.value)} />
            </div>
          </div>
          <div>
            <label className={`${labelCls} block mb-2`}>Gerados entre</label>
            <div className="flex items-center gap-2">
              <DateInput value={geradoDe} onChange={(e) => setGeradoDe(e.target.value)} />
              <span className="text-xs text-gray-400">e</span>
              <DateInput value={geradoAte} onChange={(e) => setGeradoAte(e.target.value)} />
            </div>
          </div>
        </div>

        {/* Row 3: Situação, Enviado por email, Opções de relatório */}
        <div className="grid grid-cols-3 gap-4">
          <div>
            <label className={`${labelCls} block mb-2`}>Situação</label>
            <div className="flex flex-wrap gap-3">
              {(["Todos", "Em aberto", "Quitados", "Cancelados"] as Situacao[]).map((s) => (
                <label key={s} className="flex items-center gap-1.5 cursor-pointer text-xs text-gray-700 dark:text-gray-300">
                  <input type="radio" name="situacao" value={s} checked={situacao === s} onChange={() => setSituacao(s)} className="accent-blue-600" />
                  {s}
                </label>
              ))}
            </div>
          </div>
          <div>
            <label className={`${labelCls} block mb-2`}>Enviado por email</label>
            <div className="flex flex-wrap gap-3">
              {(["Não aplica", "Já enviados", "Não enviados"] as EmailFiltro[]).map((e) => (
                <label key={e} className="flex items-center gap-1.5 cursor-pointer text-xs text-gray-700 dark:text-gray-300">
                  <input type="radio" name="emailFiltro" value={e} checked={emailFiltro === e} onChange={() => setEmailFiltro(e)} className="accent-blue-600" />
                  {e}
                </label>
              ))}
            </div>
          </div>
          <div>
            <label className={`${labelCls} block mb-2`}>Opções de relatório</label>
            <div className="flex flex-wrap gap-3">
              {(["Por Cliente", "Por Vencimento", "Por Data de geração"] as RelatorioOpcao[]).map((r) => (
                <label key={r} className="flex items-center gap-1.5 cursor-pointer text-xs text-gray-700 dark:text-gray-300">
                  <input type="radio" name="relatorio" value={r} checked={relatorio === r} onChange={() => setRelatorio(r)} className="accent-blue-600" />
                  {r}
                </label>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Search bar */}
      <div className="relative">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input
          type="text"
          placeholder="Pesquisar boletos..."
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          className={searchInputCls}
        />
        {busca && (
          <button
            onClick={() => setBusca("")}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
          >
            <X size={14} />
          </button>
        )}
      </div>

      {/* Table */}
      <div className={tableCardCls}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-gray-200 dark:border-white/10">
              <tr>
                <th className={thCls}>Data Emissão</th>
                <th className={thCls}>Cliente</th>
                <th className={thCls}>Valor</th>
                <th className={thCls}>Vencimento</th>
                <th className={thCls}>Opção</th>
                <th className={thCls}>Status</th>
                <th className={thCls}>Nota</th>
                <th className={thCls}>RPS</th>
                <th className={thIdCls}>Id</th>
                <th className={thAcoesCls}>Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {paginatedItems.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center">
                    <div className="flex flex-col items-center gap-2 text-gray-400">
                      <FileText size={32} strokeWidth={1.5} />
                      <span className="text-sm">Nenhum registro encontrado</span>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedItems.map((b) => (
                  <tr key={b.id} className={trRowCls}>
                    <td className={tdCls}>{fmtDate(b.dataEmissao)}</td>
                    <td className={tdCls}>{b.cliente}</td>
                    <td className={tdCls}>{fmtCurrency(b.valor)}</td>
                    <td className={tdCls}>{fmtDate(b.vencimento)}</td>
                    <td className={tdCls}>{b.opcao || "—"}</td>
                    <td className={tdCls}>{statusBadge(b.status)}</td>
                    <td className={tdCls}>{b.nota || "—"}</td>
                    <td className={tdCls}>{b.rps || "—"}</td>
                    <td className={tdIdCls}><IdBadge id={b.id} /></td>
                    <td className={tdAcoesCls}>
                      <div className="flex gap-1 justify-end">
                        <button
                          className={iconBtnCls}
                          title="Visualizar"
                          onClick={() => showToast("success", "Funcionalidade em desenvolvimento")}
                        >
                          <Eye size={14} />
                        </button>
                        <button
                          className={iconBtnCls}
                          title="Editar"
                          onClick={() => showToast("success", "Funcionalidade em desenvolvimento")}
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          className={iconBtnCls}
                          title="Cancelar boleto"
                          onClick={() => showToast("success", "Funcionalidade em desenvolvimento")}
                        >
                          <Ban size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <Pagination page={page} totalPages={totalPages} total={total} pageSize={pageSize} onPageChange={setPage} />
      </div>

      {/* Form Modal */}
      {modalOpen && (
        <div className={modalOverlayCls}>
          <div className={modalBoxCls}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>Novo Boleto</h2>
              <button
                onClick={() => setModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-6 space-y-4 overflow-y-auto max-h-[70vh]">

              {/* Linha 1: Escritório, Modelo, Padrão de Receitas, Homologação */}
              <div className="flex flex-wrap items-end gap-3">
                <div>
                  <label className={labelCls}>Escritório</label>
                  <select className={`${inputCls} !w-[185px]`} value={form.escritorio} onChange={(e) => setForm({ ...form, escritorio: e.target.value })}>
                    <option value="">-- Selecione --</option>
                    {escritorios.map((e) => <option key={e.id} value={String(e.id)}>{e.nome}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Modelo</label>
                  <select className={`${inputCls} !w-[185px]`} value={form.modelo} onChange={(e) => setForm({ ...form, modelo: e.target.value })}>
                    <option value="">-- Selecione --</option>
                    {modelos.map((m) => <option key={m.id} value={String(m.id)}>{m.descricao}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Padrão de Receitas</label>
                  <select className={`${inputCls} !w-[185px]`} value={form.padraoReceitas} onChange={(e) => setForm({ ...form, padraoReceitas: e.target.value })}>
                    <option value="">-- Selecione --</option>
                    {padroesReceita.map((p) => (
                      <option key={p.id} value={String(p.id)}>{p.titulo}</option>
                    ))}
                  </select>
                </div>
                <label className="flex items-center gap-2 cursor-pointer pb-1.5">
                  <input type="checkbox" checked={form.homologacao} onChange={(e) => setForm({ ...form, homologacao: e.target.checked })} className="w-3.5 h-3.5 accent-blue-600" />
                  <span className="text-xs text-gray-700 dark:text-gray-300">Homologação</span>
                </label>
              </div>

              {/* Cliente */}
              <div ref={modalClienteRef} className="relative">
                <label className={labelCls}>Cliente</label>
                <input
                  type="text"
                  className={inputCls}
                  placeholder="Digite o nome do cliente..."
                  value={form.cliente}
                  onChange={(e) => { setForm({ ...form, cliente: e.target.value }); setModalClienteDropdown(true); }}
                  onFocus={() => modalClienteSugestoes.length > 0 && setModalClienteDropdown(true)}
                  autoComplete="off"
                />
                {modalClienteDropdown && modalClienteSugestoes.length > 0 && (
                  <ul className="absolute z-50 top-full left-0 right-0 mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg shadow-lg max-h-48 overflow-y-auto text-xs">
                    {modalClienteSugestoes.map((c) => (
                      <li
                        key={c.id}
                        className="px-3 py-2 cursor-pointer hover:bg-brand-50 dark:hover:bg-brand-900/20 hover:text-brand-600 dark:hover:text-brand-400 text-gray-700 dark:text-gray-300"
                        onMouseDown={() => { setForm((f) => ({ ...f, cliente: c.nome })); setModalClienteDropdown(false); }}
                      >
                        {c.nome}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Item da Venda */}
              <div ref={itemVendaRef} className="relative">
                <label className={labelCls}>Item da Venda <span className="normal-case font-normal text-gray-400">(Gerar fatura)</span></label>
                <input
                  type="text"
                  className={inputCls}
                  placeholder="Informe parte do Código ou Descrição para pesquisar o item..."
                  value={form.itemVenda}
                  onChange={(e) => { setForm({ ...form, itemVenda: e.target.value }); setItemVendaDropdown(true); }}
                  onFocus={() => itemVendaSugestoes.length > 0 && setItemVendaDropdown(true)}
                  autoComplete="off"
                />
                {itemVendaDropdown && itemVendaSugestoes.length > 0 && (
                  <ul className="absolute z-50 top-full left-0 right-0 mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg shadow-lg max-h-48 overflow-y-auto text-xs">
                    {itemVendaSugestoes.map((s) => (
                      <li
                        key={s.id}
                        className="px-3 py-2 cursor-pointer hover:bg-brand-50 dark:hover:bg-brand-900/20 hover:text-brand-600 dark:hover:text-brand-400 text-gray-700 dark:text-gray-300"
                        onMouseDown={() => { setForm((f) => ({ ...f, itemVenda: s.codigo ? `${s.codigo} - ${s.descricao}` : s.descricao })); setItemVendaDropdown(false); }}
                      >
                        {s.codigo && <span className="font-medium text-gray-500 dark:text-gray-400 mr-1">[{s.codigo}]</span>}
                        {s.descricao}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Valor, Vencimento, Repetição */}
              <div className="flex gap-4 items-end">
                <div className="w-36">
                  <label className={labelCls}>Valor</label>
                  <input
                    type="text"
                    className={inputCls}
                    value={form.valor}
                    onChange={(e) => setForm({ ...form, valor: maskCurrency(e.target.value) })}
                    placeholder="R$ 0,00"
                  />
                </div>
                <div>
                  <label className={labelCls}>Vencimento</label>
                  <DateInput value={form.vencimento} onChange={(e) => setForm({ ...form, vencimento: e.target.value })} />
                </div>
                <div className="w-20">
                  <label className={labelCls}>Repetição</label>
                  <input
                    type="text"
                    className={inputCls}
                    value={form.repeticao}
                    onChange={(e) => setForm({ ...form, repeticao: e.target.value })}
                  />
                </div>
              </div>

              {/* Instruções individuais */}
              <div>
                <label className={labelCls}>Instruções individuais</label>
                <div className="flex gap-1">
                  <textarea
                    className={textareaCls}
                    placeholder="Instruções para o boleto..."
                    value={form.instrucoes}
                    onChange={(e) => setForm({ ...form, instrucoes: e.target.value })}
                  />
                  <button className={`${iconBtnCls} self-end`} title="Pesquisar instrução" onClick={handleAbrirInstrucaoPicker}><Search size={13} /></button>
                </div>
              </div>

              {/* Checkboxes */}
              <div className="flex gap-6">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={form.enviarEmail} onChange={(e) => setForm({ ...form, enviarEmail: e.target.checked })} className="w-3.5 h-3.5 accent-blue-600" />
                  <span className="text-xs text-gray-700 dark:text-gray-300">Enviar por e-mail</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={form.permiteReplicagem} onChange={(e) => setForm({ ...form, permiteReplicagem: e.target.checked })} className="w-3.5 h-3.5 accent-blue-600" />
                  <span className="text-xs text-gray-700 dark:text-gray-300">Permite replicagem</span>
                </label>
              </div>

              {/* E-mail alternativo */}
              <div>
                <label className={labelCls}>E-mail alternativo</label>
                <input
                  type="email"
                  className={inputCls}
                  placeholder="email@exemplo.com.br"
                  value={form.emailAlternativo}
                  onChange={(e) => setForm({ ...form, emailAlternativo: e.target.value })}
                />
              </div>
            </div>

            <div className={modalFooterCls}>
              <button className={btnSecondaryCls} onClick={handleCancel}>
                Cancelar
              </button>
              <button className={btnPrimaryCls} onClick={handleSave}>
                Salvar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Ações em Massa */}
      {acoesMassaOpen && (
        <div className={modalOverlayCls}>
          <div className={`${modalBoxCls} !max-w-lg`}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>Ações em Massa</h2>
              <button onClick={() => setAcoesMassaOpen(false)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition">
                <X size={18} />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-xs text-gray-600 dark:text-gray-400">
                Selecione as ações desejadas e clique em confirmar para ativar as ações em massa.
              </p>

              <div className="space-y-2">
                {ACOES_MASSA.map((acao) => (
                  <label key={acao.key} className="flex items-center gap-3 cursor-pointer py-1">
                    <input
                      type="radio"
                      name="acaoMassa"
                      value={acao.key}
                      checked={acaoSelecionada === acao.key}
                      onChange={() => setAcaoSelecionada(acao.key)}
                      className="accent-blue-600 w-3.5 h-3.5 shrink-0"
                    />
                    <span className="text-xs text-gray-700 dark:text-gray-300">{acao.label}</span>
                    {acao.key === "padrao-receita" && (
                      <select className={`${inputCls} !w-48`} value={acaoPadraoReceita} onChange={(e) => setAcaoPadraoReceita(e.target.value)}>
                        <option value="">-- Selecione --</option>
                        {padroesReceita.map((p) => (
                          <option key={p.id} value={String(p.id)}>{p.titulo}</option>
                        ))}
                      </select>
                    )}
                    {acao.key === "vencimento" && (
                      <DateInput value={acaoVencimento} onChange={(e) => setAcaoVencimento(e.target.value)} />
                    )}
                    {acao.key === "reajustar" && (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          className={`${inputCls} !w-20`}
                          value={acaoReajuste}
                          onChange={(e) => setAcaoReajuste(e.target.value.replace(/[^\d.,]/g, ""))}
                          placeholder="0,00"
                        />
                        <span className="text-xs text-gray-500">%</span>
                      </div>
                    )}
                  </label>
                ))}
              </div>

              <div className="pt-2 border-t border-gray-100 dark:border-gray-700">
                <label className={`${labelCls} block mb-2`}>Volume para ações</label>
                <div className="flex gap-8">
                  {(["todos", "marcados"] as const).map((v) => (
                    <label key={v} className="flex items-center gap-1.5 cursor-pointer text-xs text-gray-700 dark:text-gray-300">
                      <input
                        type="radio"
                        name="acaoVolumeMassa"
                        value={v}
                        checked={acaoVolume === v}
                        onChange={() => setAcaoVolume(v)}
                        className="accent-blue-600"
                      />
                      {v === "todos" ? "Todos os boletos" : "Só os marcados"}
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <div className={modalFooterCls}>
              <button className={btnSecondaryCls} onClick={() => setAcoesMassaOpen(false)}>Cancelar</button>
              <button className={btnPrimaryCls} onClick={handleAcoesMassaConfirmar} disabled={!acaoSelecionada}>
                Confirmar Ações em Massa
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Download */}
      {downloadOpen && (
        <div className={modalOverlayCls}>
          <div className={`${modalBoxCls} !max-w-md`}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>Download de Boletos</h2>
              <button onClick={() => setDownloadOpen(false)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition">
                <X size={18} />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <div>
                <label className={`${labelCls} block mb-2`}>Boletos gerados entre</label>
                <div className="flex items-center gap-3">
                  <DateInput value={downloadForm.geradoDe} onChange={(e) => setDownloadForm({ ...downloadForm, geradoDe: e.target.value })} />
                  <span className="text-sm text-gray-500 dark:text-gray-400">e</span>
                  <DateInput value={downloadForm.geradoAte} onChange={(e) => setDownloadForm({ ...downloadForm, geradoAte: e.target.value })} />
                </div>
              </div>

              <div>
                <label className={`${labelCls} block mb-2`}>Boletos com vencimento entre</label>
                <div className="flex items-center gap-3">
                  <DateInput value={downloadForm.vencDe} onChange={(e) => setDownloadForm({ ...downloadForm, vencDe: e.target.value })} />
                  <span className="text-sm text-gray-500 dark:text-gray-400">e</span>
                  <DateInput value={downloadForm.vencAte} onChange={(e) => setDownloadForm({ ...downloadForm, vencAte: e.target.value })} />
                </div>
              </div>
            </div>

            <div className={modalFooterCls}>
              <button className={btnSecondaryCls} onClick={() => setDownloadOpen(false)}>Cancelar</button>
              <button className={btnPrimaryCls} onClick={handleDownloadConfirmar}>Download</button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Replicar */}
      {replicarOpen && (
        <div className={modalOverlayCls}>
          <div className={`${modalBoxCls} !max-w-md`}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>Replicar Boletos</h2>
              <button onClick={() => setReplicarOpen(false)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition">
                <X size={18} />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {/* Texto explicativo */}
              <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
                Serão replicados todos os boletos marcados com a opção{" "}
                <span className="font-semibold text-brand-600 dark:text-brand-400 italic">Permite replicagem</span>{" "}
                para o período informado abaixo.
              </p>

              {/* Boletos com vencimento no período */}
              <div>
                <label className={labelCls}>Boletos com vencimento no período</label>
                <DateInput
                  value={replicarForm.periodo}
                  onChange={(e) => setReplicarForm({ ...replicarForm, periodo: e.target.value })}
                />
              </div>

              {/* Número de repetições */}
              <div>
                <label className={labelCls}>Número de repetições</label>
                <input
                  type="text"
                  className={`${inputCls} !w-24`}
                  value={replicarForm.numRepeticoes}
                  onChange={(e) => setReplicarForm({ ...replicarForm, numRepeticoes: e.target.value })}
                />
              </div>

              {/* Valor dos novos boletos */}
              <div>
                <label className={labelCls}>Valor dos novos boletos</label>
                <div className="flex items-center gap-2">
                  <select
                    className={`${inputCls} !w-20`}
                    value={replicarForm.valorOperador}
                    onChange={(e) => setReplicarForm({ ...replicarForm, valorOperador: e.target.value })}
                  >
                    <option value="=">=</option>
                    <option value="+">+</option>
                    <option value="-">-</option>
                    <option value="*">×</option>
                  </select>
                  <input
                    type="text"
                    className={`${inputCls} !w-32`}
                    placeholder="R$ 0,00"
                    value={replicarForm.valorNovo}
                    onChange={(e) => setReplicarForm({ ...replicarForm, valorNovo: maskCurrency(e.target.value) })}
                  />
                </div>
              </div>

              {/* Checkbox */}
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={replicarForm.incluirCompetencia}
                  onChange={(e) => setReplicarForm({ ...replicarForm, incluirCompetencia: e.target.checked })}
                  className="w-3.5 h-3.5 accent-blue-600"
                />
                <span className="text-xs text-gray-700 dark:text-gray-300">Incluir competência das observações</span>
              </label>

              {/* Volume para ações */}
              <div>
                <label className={`${labelCls} block mb-2`}>Volume para ações</label>
                <div className="flex gap-6">
                  {(["todos", "marcados"] as const).map((v) => (
                    <label key={v} className="flex items-center gap-1.5 cursor-pointer text-xs text-gray-700 dark:text-gray-300">
                      <input
                        type="radio"
                        name="replicarVolume"
                        value={v}
                        checked={replicarForm.volume === v}
                        onChange={() => setReplicarForm({ ...replicarForm, volume: v })}
                        className="accent-blue-600"
                      />
                      {v === "todos" ? "Todos os boletos" : "Só os marcados"}
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <div className={modalFooterCls}>
              <button className={btnSecondaryCls} onClick={() => setReplicarOpen(false)}>Cancelar</button>
              <button className={btnPrimaryCls} onClick={handleReplicarConfirmar}>Replicar</button>
            </div>
          </div>
        </div>
      )}

      {/* Modal seletor de Instruções Padronizadas */}
      {instrucaoPickerOpen && (
        <div className={modalOverlayCls} style={{ zIndex: 9999999 }}>
          <div className={`${modalBoxCls} !max-w-lg`}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>Instruções Padronizadas</h2>
              <button onClick={() => setInstrucaoPickerOpen(false)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition">
                <X size={18} />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <div className="relative">
                <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                <input
                  type="text"
                  autoFocus
                  placeholder="Pesquisar instrução..."
                  value={instrucaoBusca}
                  onChange={(e) => setInstrucaoBusca(e.target.value)}
                  className={`${searchInputCls}`}
                />
                {instrucaoBusca && (
                  <button onClick={() => setInstrucaoBusca("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                    <X size={13} />
                  </button>
                )}
              </div>
              <ul className="divide-y divide-gray-100 dark:divide-gray-700 max-h-72 overflow-y-auto rounded-lg border border-gray-200 dark:border-gray-600">
                {instrucoesFiltradas.length === 0 ? (
                  <li className="py-8 text-center text-sm text-gray-400">Nenhuma instrução encontrada</li>
                ) : (
                  instrucoesFiltradas.map((i) => (
                    <li
                      key={i.id}
                      className="px-3 py-2.5 text-xs text-gray-700 dark:text-gray-300 cursor-pointer hover:bg-brand-50 dark:hover:bg-brand-900/20 hover:text-brand-600 dark:hover:text-brand-400 transition"
                      onClick={() => {
                        setForm((f) => ({ ...f, instrucoes: f.instrucoes ? `${f.instrucoes}\n${i.descricao}` : i.descricao }));
                        setInstrucaoPickerOpen(false);
                      }}
                    >
                      {i.descricao}
                    </li>
                  ))
                )}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
