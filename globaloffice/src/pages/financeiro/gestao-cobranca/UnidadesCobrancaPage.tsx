import { useState, useRef, useEffect, useCallback } from "react";
import { Search, X, Plus, Pencil, Trash2, Users, Eraser, Loader2, Save } from "lucide-react";
import {
  inputCls,
  labelCls,
  selectCls,
  textareaCls,
  sectionTitleCls,
  btnPrimaryCls,
  btnSecondaryCls,
  iconBtnCls,
  thCls,
  tdCls,
  thIdCls,
  tdIdCls,
  thAcoesCls,
  tdAcoesCls,
  trRowCls,
  tableCardCls,
  modalOverlayCls,
  modalBoxCls,
  modalHeaderCls,
  modalTitleCls,
  modalFooterCls,
  searchInputCls,
  maskCpf,
  maskCep,
  maskPhone,
} from "../../../styles/form";
import { api, getErrorMessage } from "../../../services/api";
import { useToast } from "../../../hooks/useToast";
import { useConfirmDialog } from "../../../hooks/useConfirmDialog";
import { Toast } from "../../../components/common/Toast";
import { ConfirmDialog } from "../../../components/common/ConfirmDialog";
import { IdBadge } from "../../../components/common/IdBadge";
import { Janela } from "../../../components/ui/Janela";
import { ListaVazia } from "../../../components/ui/ListaVazia";
import { EsqueletoTabela } from "../../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../../components/ui/ErroCarregamento";
import { useOrdenacao } from "../../../hooks/useOrdenacao";
import { ThOrdenavel } from "../../../components/ui/ThOrdenavel";
import { usePermission } from "../../../hooks/usePermission";

const UF_ESTADOS = [
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG",
  "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO",
];

const TIPOS_CONTATO_UNIDADE = ["Dependente", "Imobiliária", "Procurador", "Proprietário", "Residente"];

interface Unidade {
  id: number;
  clienteId: number | null;
  clienteNome: string | null;
  identificacaoUnidade: string;
  nomeContato: string | null;
  cpf: string | null;
  tipoContato: string | null;
  cep: string | null;
  endereco: string | null;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  cidade: string | null;
  uf: string | null;
  email: string | null;
  telefone: string | null;
  celular: string | null;
  observacoes: string | null;
}

interface Contato {
  id: number;
  unidadeId: number;
  nomeContato: string;
  cpf: string | null;
  tipoContato: string | null;
  cep: string | null;
  endereco: string | null;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  cidade: string | null;
  uf: string | null;
  email: string | null;
  telefone: string | null;
  celular: string | null;
  observacoes: string | null;
}

interface OpcaoBusca {
  id: number;
  nome: string;
}

const emptyForm = () => ({
  cliente: "",
  identificacaoUnidade: "",
  nomeContato: "",
  cpf: "",
  tipoContato: "",
  cep: "",
  endereco: "",
  numero: "",
  complemento: "",
  bairro: "",
  cidade: "",
  uf: "",
  email: "",
  telefone: "",
  celular: "",
  observacoes: "",
});

const emptyContatoForm = () => ({
  nomeContato: "",
  cpf: "",
  tipoContato: "",
  cep: "",
  endereco: "",
  numero: "",
  complemento: "",
  bairro: "",
  cidade: "",
  uf: "",
  email: "",
  telefone: "",
  celular: "",
  observacoes: "",
});

export default function UnidadesCobrancaPage() {
  const pode = usePermission("cobranca-unidades");
  const [unidades, setUnidades] = useState<Unidade[]>([]);
  const [loading, setLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(emptyForm());
  const [formClienteId, setFormClienteId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const { toast, showToast } = useToast();
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();

  const load = useCallback(() => {
    setLoading(true);
    setErroCarga(false);
    api
      .get("/v1/gestao-cobranca/unidades")
      .then((res) => setUnidades(Array.isArray(res.data) ? res.data : res.data?.data ?? []))
      .catch(() => setErroCarga(true))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const [cepLoading, setCepLoading] = useState(false);
  const buscarCep = async (cep: string) => {
    const digits = cep.replace(/\D/g, "");
    if (digits.length !== 8) return;
    setCepLoading(true);
    try {
      const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`);
      const data = await res.json();
      if (!data.erro) {
        setForm((f) => ({
          ...f,
          endereco: data.logradouro || f.endereco,
          bairro: data.bairro || f.bairro,
          cidade: data.localidade || f.cidade,
          uf: data.uf || f.uf,
        }));
      }
    } catch { /* silencioso */ }
    finally { setCepLoading(false); }
  };

  const [filtroCliente, setFiltroCliente] = useState("");
  const [filtroClienteId, setFiltroClienteId] = useState<number | null>(null);
  const [clienteSugestoes, setClienteSugestoes] = useState<OpcaoBusca[]>([]);
  const [clienteDropdown, setClienteDropdown] = useState(false);
  const clienteRef = useRef<HTMLDivElement>(null);
  const skipClienteSearchRef = useRef(false);

  useEffect(() => {
    if (skipClienteSearchRef.current) { skipClienteSearchRef.current = false; return; }
    const q = filtroCliente.trim();
    if (q.length < 2) { setClienteSugestoes([]); setClienteDropdown(false); return; }
    const timer = setTimeout(async () => {
      try {
        const res = await api.get("/v1/pessoas", { params: { nome: q, limit: 10, tipoCliente: "true" } });
        const lista = Array.isArray(res.data) ? res.data : res.data?.data ?? [];
        setClienteSugestoes(lista.map((p: any) => ({ id: p.id, nome: p.nome })));
        setClienteDropdown(true);
      } catch { setClienteSugestoes([]); }
    }, 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtroCliente]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (clienteRef.current && !clienteRef.current.contains(e.target as Node)) setClienteDropdown(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const filtered = unidades.filter((u) => {
    const term = search.toLowerCase();
    const matchesBusca =
      !term ||
      [u.identificacaoUnidade, u.nomeContato, u.clienteNome, u.cpf, u.email, u.telefone, u.celular].some((f) =>
        (f ?? "").toLowerCase().includes(term)
      );
    const matchesCliente = !filtroCliente.trim() || (u.clienteNome ?? "").toLowerCase().includes(filtroCliente.toLowerCase());
    return matchesBusca && matchesCliente;
  });
  const ordem = useOrdenacao(filtered);

  const handleApagarFiltro = () => {
    setFiltroCliente("");
    setFiltroClienteId(null);
    setSearch("");
  };

  const handleSave = async () => {
    if (!form.identificacaoUnidade.trim()) {
      showToast("error", "Informe a identificação da unidade.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        clienteId: formClienteId,
        clienteNome: form.cliente || null,
        identificacaoUnidade: form.identificacaoUnidade.trim(),
        nomeContato: form.nomeContato || null,
        cpf: form.cpf || null,
        tipoContato: form.tipoContato || null,
        cep: form.cep || null,
        endereco: form.endereco || null,
        numero: form.numero || null,
        complemento: form.complemento || null,
        bairro: form.bairro || null,
        cidade: form.cidade || null,
        uf: form.uf || null,
        email: form.email || null,
        telefone: form.telefone || null,
        celular: form.celular || null,
        observacoes: form.observacoes || null,
      };
      if (editingId == null) {
        await api.post("/v1/gestao-cobranca/unidades", payload);
        showToast("success", "Unidade cadastrada com sucesso!");
      } else {
        await api.put(`/v1/gestao-cobranca/unidades/${editingId}`, payload);
        showToast("success", "Unidade atualizada com sucesso!");
      }
      setModalOpen(false);
      setForm(emptyForm());
      setEditingId(null);
      load();
    } catch (err) {
      showToast("error", getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const openNew = () => {
    if (!filtroClienteId) {
      showToast("error", "Selecione um cliente no filtro antes de criar uma nova unidade.");
      return;
    }
    setEditingId(null);
    setFormClienteId(filtroClienteId);
    setForm({ ...emptyForm(), cliente: filtroCliente });
    setModalOpen(true);
  };

  const openEdit = (item: Unidade) => {
    setEditingId(item.id);
    setFormClienteId(item.clienteId);
    setForm({
      cliente: item.clienteNome ?? "",
      identificacaoUnidade: item.identificacaoUnidade,
      nomeContato: item.nomeContato ?? "",
      cpf: item.cpf ?? "",
      tipoContato: item.tipoContato ?? "",
      cep: item.cep ?? "",
      endereco: item.endereco ?? "",
      numero: item.numero ?? "",
      complemento: item.complemento ?? "",
      bairro: item.bairro ?? "",
      cidade: item.cidade ?? "",
      uf: item.uf ?? "",
      email: item.email ?? "",
      telefone: item.telefone ?? "",
      celular: item.celular ?? "",
      observacoes: item.observacoes ?? "",
    });
    setModalOpen(true);
  };

  const handleCancel = () => {
    setForm(emptyForm());
    setEditingId(null);
    setModalOpen(false);
  };

  const handleExcluir = (item: Unidade) => {
    askConfirm({
      title: "Excluir unidade",
      message: `Excluir a unidade "${item.identificacaoUnidade}"?`,
      confirmLabel: "Excluir",
      variant: "danger",
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.delete(`/v1/gestao-cobranca/unidades/${item.id}`);
            showToast("success", "Unidade excluída com sucesso!");
            load();
          } catch (err) {
            showToast("error", getErrorMessage(err));
          }
        } finally {
          closeDialog();
        }
      },
    });
  };

  const [contatosModal, setContatosModal] = useState<{ open: boolean; unidade: Unidade | null }>({ open: false, unidade: null });
  const [contatos, setContatos] = useState<Contato[]>([]);
  const [contatosLoading, setContatosLoading] = useState(false);
  const [contatoForm, setContatoForm] = useState(emptyContatoForm());
  const [editingContatoId, setEditingContatoId] = useState<number | null>(null);
  const [showContatoForm, setShowContatoForm] = useState(false);
  const [contatoSaving, setContatoSaving] = useState(false);
  const [cepContatoLoading, setCepContatoLoading] = useState(false);

  const loadContatos = useCallback((unidadeId: number) => {
    setContatosLoading(true);
    api
      .get(`/v1/gestao-cobranca/unidades/${unidadeId}/contatos`)
      .then((res) => setContatos(Array.isArray(res.data) ? res.data : res.data?.data ?? []))
      .catch(() => showToast("error", "Erro ao carregar contatos."))
      .finally(() => setContatosLoading(false));
  }, [showToast]);

  const handleListaContatos = (item: Unidade) => {
    setContatosModal({ open: true, unidade: item });
    setContatoForm(emptyContatoForm());
    setEditingContatoId(null);
    setShowContatoForm(false);
    loadContatos(item.id);
  };

  const closeContatosModal = () => {
    setContatosModal({ open: false, unidade: null });
    setContatos([]);
    setContatoForm(emptyContatoForm());
    setEditingContatoId(null);
    setShowContatoForm(false);
  };

  const openNovoContatoForm = () => {
    setEditingContatoId(null);
    setContatoForm(emptyContatoForm());
    setShowContatoForm(true);
  };

  const buscarCepContato = async (cep: string) => {
    const digits = cep.replace(/\D/g, "");
    if (digits.length !== 8) return;
    setCepContatoLoading(true);
    try {
      const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`);
      const data = await res.json();
      if (!data.erro) {
        setContatoForm((f) => ({
          ...f,
          endereco: data.logradouro || f.endereco,
          bairro: data.bairro || f.bairro,
          cidade: data.localidade || f.cidade,
          uf: data.uf || f.uf,
        }));
      }
    } catch { /* silencioso */ }
    finally { setCepContatoLoading(false); }
  };

  const handleEditContato = (c: Contato) => {
    setEditingContatoId(c.id);
    setShowContatoForm(true);
    setContatoForm({
      nomeContato: c.nomeContato,
      cpf: c.cpf ?? "",
      tipoContato: c.tipoContato ?? "",
      cep: c.cep ?? "",
      endereco: c.endereco ?? "",
      numero: c.numero ?? "",
      complemento: c.complemento ?? "",
      bairro: c.bairro ?? "",
      cidade: c.cidade ?? "",
      uf: c.uf ?? "",
      email: c.email ?? "",
      telefone: c.telefone ?? "",
      celular: c.celular ?? "",
      observacoes: c.observacoes ?? "",
    });
  };

  const handleCancelEditContato = () => {
    setEditingContatoId(null);
    setContatoForm(emptyContatoForm());
    setShowContatoForm(false);
  };

  const handleSaveContato = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contatosModal.unidade) return;
    if (!contatoForm.nomeContato.trim()) {
      showToast("error", "Informe o nome do contato.");
      return;
    }
    setContatoSaving(true);
    try {
      const payload = {
        nomeContato: contatoForm.nomeContato.trim(),
        cpf: contatoForm.cpf || null,
        tipoContato: contatoForm.tipoContato || null,
        cep: contatoForm.cep || null,
        endereco: contatoForm.endereco || null,
        numero: contatoForm.numero || null,
        complemento: contatoForm.complemento || null,
        bairro: contatoForm.bairro || null,
        cidade: contatoForm.cidade || null,
        uf: contatoForm.uf || null,
        email: contatoForm.email || null,
        telefone: contatoForm.telefone || null,
        celular: contatoForm.celular || null,
        observacoes: contatoForm.observacoes || null,
      };
      const unidadeId = contatosModal.unidade.id;
      if (editingContatoId == null) {
        await api.post(`/v1/gestao-cobranca/unidades/${unidadeId}/contatos`, payload);
        showToast("success", "Contato adicionado com sucesso!");
      } else {
        await api.put(`/v1/gestao-cobranca/unidades/${unidadeId}/contatos/${editingContatoId}`, payload);
        showToast("success", "Contato atualizado com sucesso!");
      }
      setContatoForm(emptyContatoForm());
      setEditingContatoId(null);
      setShowContatoForm(false);
      loadContatos(unidadeId);
    } catch (err) {
      showToast("error", getErrorMessage(err));
    } finally {
      setContatoSaving(false);
    }
  };

  const handleRemoveContato = (c: Contato) => {
    if (!contatosModal.unidade) return;
    const unidadeId = contatosModal.unidade.id;
    askConfirm({
      title: "Excluir contato",
      message: `Excluir o contato "${c.nomeContato}"?`,
      confirmLabel: "Excluir",
      variant: "danger",
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.delete(`/v1/gestao-cobranca/unidades/${unidadeId}/contatos/${c.id}`);
            showToast("success", "Contato excluído com sucesso!");
            loadContatos(unidadeId);
          } catch (err) {
            showToast("error", getErrorMessage(err));
          }
        } finally {
          closeDialog();
        }
      },
    });
  };

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <ConfirmDialog open={dialog.open} title={dialog.title} message={dialog.message} confirmLabel={dialog.confirmLabel} variant={dialog.variant} onConfirm={dialog.onConfirm} onCancel={closeDialog} />

      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-gray-800 dark:text-white">Unidades de Cobrança</h1>
        <div className="flex items-center gap-2">
          <button className={btnSecondaryCls} onClick={handleApagarFiltro}>
            <Eraser size={15} /> Apagar Filtros
          </button>
          {pode.canCreate && <button className={btnPrimaryCls} onClick={openNew}>
            <Plus size={16} /> Novo
          </button>}
        </div>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-4 space-y-4">
        <div className="w-full sm:w-[320px]">
          <label className={labelCls}>Cliente</label>
          <div ref={clienteRef} className="relative flex items-center gap-2">
            <input
              type="text"
              className={inputCls}
              placeholder="Pesquisar cliente..."
              value={filtroCliente}
              autoComplete="off"
              onChange={(e) => { setFiltroCliente(e.target.value); setFiltroClienteId(null); setClienteDropdown(true); }}
              onFocus={() => clienteSugestoes.length > 0 && setClienteDropdown(true)}
            />
            {filtroCliente && (
              <button
                type="button"
                onClick={() => { skipClienteSearchRef.current = true; setFiltroCliente(""); setFiltroClienteId(null); }}
                className="text-gray-400 hover:text-red-600 transition"
                title="Limpar cliente"
              >
                <X size={16} />
              </button>
            )}
            {clienteDropdown && clienteSugestoes.length > 0 && (
              <ul className="absolute z-50 top-full left-0 right-0 mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg shadow-lg max-h-48 overflow-y-auto text-xs">
                {clienteSugestoes.map((f) => (
                  <li
                    key={f.id}
                    className="px-3 py-2 cursor-pointer hover:bg-brand-50 dark:hover:bg-brand-900/20 hover:text-brand-600 dark:hover:text-brand-400 text-gray-700 dark:text-gray-300"
                    onMouseDown={() => { skipClienteSearchRef.current = true; setFiltroCliente(f.nome); setFiltroClienteId(f.id); setClienteDropdown(false); }}
                  >
                    {f.nome}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
        <input
          type="text"
          placeholder="Buscar por unidade, proprietário, cliente, CPF/CNPJ, email ou telefone..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className={searchInputCls}
        />
        {search && (
          <button aria-label="Limpar"
            onClick={() => setSearch("")}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className={tableCardCls}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 dark:bg-gray-700">
              <tr>
                <ThOrdenavel ordem={ordem} campo="identificacaoUnidade" className={thCls}>Unidade</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="nomeContato" className={thCls}>Proprietário</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="clienteNome" className={thCls}>Cliente</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="id" className={thIdCls}>ID</ThOrdenavel>
                <th className={thAcoesCls}>Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {loading ? (
                <EsqueletoTabela comoLinhas colunas={5} />
              ) : erroCarga ? (
                <ErroCarregamento comoLinha colunas={5} aoTentarDeNovo={() => load()} />
              ) : filtered.length === 0 ? (
                <ListaVazia comoLinha colunas={5} titulo="Nenhuma unidade cadastrada" acao={{ rotulo: "Cadastrar unidade", aoClicar: openNew }} filtro={search.trim() ? { termo: search, aoLimpar: () => setSearch("") } : undefined} />
              ) : (
                ordem.itens.map((u) => (
                  <tr key={u.id} className={trRowCls}>
                    <td className={tdCls}>{u.identificacaoUnidade}</td>
                    <td className={tdCls}>{u.nomeContato ?? "—"}</td>
                    <td className={tdCls}>{u.clienteNome ?? "—"}</td>
                    <td className={tdIdCls}><IdBadge id={u.id} /></td>
                    <td className={tdAcoesCls}>
                      <div className="flex items-center justify-center gap-1">
                        <button
                          className={iconBtnCls}
                          title="Editar"
                          onClick={() => openEdit(u)}
                        >
                          <Pencil size={15} />
                        </button>
                        {pode.canDelete && <button
                          className={iconBtnCls}
                          title="Excluir"
                          onClick={() => handleExcluir(u)}
                        >
                          <Trash2 size={15} />
                        </button>}
                        <button
                          className={iconBtnCls}
                          title="Lista de Contatos"
                          onClick={() => handleListaContatos(u)}
                        >
                          <Users size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <Janela aoFechar={handleCancel} className={modalOverlayCls}>
          <div className={modalBoxCls}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>{editingId == null ? "Nova Unidade" : "Editar Unidade"}</h2>
            </div>

            <div className="p-6 space-y-3 max-h-[75vh] overflow-y-auto">
              <div>
                <label htmlFor="unidades-cobranca-cliente" className={labelCls}>Cliente</label>
                <input id="unidades-cobranca-cliente"
                  type="text"
                  className={inputCls + " opacity-70 cursor-not-allowed"}
                  value={form.cliente}
                  disabled
                  readOnly
                />
              </div>
              <div>
                <label htmlFor="unidades-cobranca-identificacao-da-unidade" className={labelCls}>Identificação da Unidade</label>
                <input id="unidades-cobranca-identificacao-da-unidade"
                  type="text"
                  className={inputCls}
                  placeholder="Ex: Bloco A - Apto 101"
                  value={form.identificacaoUnidade}
                  onChange={(e) => setForm({ ...form, identificacaoUnidade: e.target.value })}
                />
              </div>

              <p className={sectionTitleCls + " border-t border-gray-100 dark:border-gray-700 pt-3"}>
                Contatos das Unidades
              </p>

              <div className="grid grid-cols-12 gap-3">
                <div className="col-span-6">
                  <label htmlFor="unidades-cobranca-nome-do-contato" className={labelCls}>Nome do Contato</label>
                  <input id="unidades-cobranca-nome-do-contato"
                    type="text"
                    className={inputCls}
                    placeholder="Nome do contato"
                    value={form.nomeContato}
                    onChange={(e) => setForm({ ...form, nomeContato: e.target.value })}
                  />
                </div>
                <div className="col-span-3">
                  <label htmlFor="unidades-cobranca-cpf" className={labelCls}>CPF</label>
                  <input id="unidades-cobranca-cpf"
                    type="text"
                    className={inputCls}
                    placeholder="000.000.000-00"
                    value={form.cpf}
                    onChange={(e) => setForm({ ...form, cpf: maskCpf(e.target.value) })}
                  />
                </div>
                <div className="col-span-3">
                  <label htmlFor="unidades-cobranca-tipo-de-contato" className={labelCls}>Tipo de Contato</label>
                  <select id="unidades-cobranca-tipo-de-contato"
                    className={selectCls}
                    value={form.tipoContato}
                    onChange={(e) => setForm({ ...form, tipoContato: e.target.value })}
                  >
                    <option value="">-- Selecione --</option>
                    {TIPOS_CONTATO_UNIDADE.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-12 gap-3">
                <div className="col-span-3">
                  <label htmlFor="unidades-cobranca-cep" className={labelCls}>
                    CEP {cepLoading && <span className="text-brand-500 normal-case text-3xs">buscando...</span>}
                  </label>
                  <input id="unidades-cobranca-cep"
                    type="text"
                    className={inputCls}
                    placeholder="00000-000"
                    value={form.cep}
                    onChange={(e) => setForm({ ...form, cep: maskCep(e.target.value) })}
                    onBlur={(e) => buscarCep(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-12 gap-3">
                <div className="col-span-9">
                  <label htmlFor="unidades-cobranca-endereco" className={labelCls}>Endereço</label>
                  <input id="unidades-cobranca-endereco"
                    type="text"
                    className={inputCls}
                    placeholder="Rua, Avenida..."
                    value={form.endereco}
                    onChange={(e) => setForm({ ...form, endereco: e.target.value })}
                  />
                </div>
                <div className="col-span-3">
                  <label htmlFor="unidades-cobranca-numero" className={labelCls}>Número</label>
                  <input id="unidades-cobranca-numero"
                    type="text"
                    className={inputCls}
                    value={form.numero}
                    onChange={(e) => setForm({ ...form, numero: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-12 gap-3">
                <div className="col-span-6">
                  <label htmlFor="unidades-cobranca-complemento" className={labelCls}>Complemento</label>
                  <input id="unidades-cobranca-complemento"
                    type="text"
                    className={inputCls}
                    placeholder="Apto, Sala..."
                    value={form.complemento}
                    onChange={(e) => setForm({ ...form, complemento: e.target.value })}
                  />
                </div>
                <div className="col-span-6">
                  <label htmlFor="unidades-cobranca-bairro" className={labelCls}>Bairro</label>
                  <input id="unidades-cobranca-bairro"
                    type="text"
                    className={inputCls}
                    value={form.bairro}
                    onChange={(e) => setForm({ ...form, bairro: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-12 gap-3">
                <div className="col-span-9">
                  <label htmlFor="unidades-cobranca-cidade" className={labelCls}>Cidade</label>
                  <input id="unidades-cobranca-cidade"
                    type="text"
                    className={inputCls}
                    value={form.cidade}
                    onChange={(e) => setForm({ ...form, cidade: e.target.value })}
                  />
                </div>
                <div className="col-span-3">
                  <label htmlFor="unidades-cobranca-uf" className={labelCls}>UF</label>
                  <select id="unidades-cobranca-uf"
                    className={selectCls}
                    value={form.uf}
                    onChange={(e) => setForm({ ...form, uf: e.target.value })}
                  >
                    <option value="">UF</option>
                    {UF_ESTADOS.map((uf) => (
                      <option key={uf} value={uf}>{uf}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-12 gap-3">
                <div className="col-span-6">
                  <label htmlFor="unidades-cobranca-email" className={labelCls}>Email</label>
                  <input id="unidades-cobranca-email"
                    type="email"
                    className={inputCls}
                    placeholder="email@exemplo.com"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                  />
                </div>
                <div className="col-span-3">
                  <label htmlFor="unidades-cobranca-telefone" className={labelCls}>Telefone</label>
                  <input id="unidades-cobranca-telefone"
                    type="text"
                    className={inputCls}
                    placeholder="(00) 0000-0000"
                    value={form.telefone}
                    onChange={(e) => setForm({ ...form, telefone: maskPhone(e.target.value) })}
                  />
                </div>
                <div className="col-span-3">
                  <label htmlFor="unidades-cobranca-celular" className={labelCls}>Celular</label>
                  <input id="unidades-cobranca-celular"
                    type="text"
                    className={inputCls}
                    placeholder="(00) 00000-0000"
                    value={form.celular}
                    onChange={(e) => setForm({ ...form, celular: maskPhone(e.target.value) })}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="unidades-cobranca-observacoes" className={labelCls}>Observações</label>
                <textarea id="unidades-cobranca-observacoes"
                  className={textareaCls}
                  placeholder="Observações sobre a unidade ou o contato"
                  value={form.observacoes}
                  onChange={(e) => setForm({ ...form, observacoes: e.target.value })}
                />
              </div>
            </div>

            <div className={modalFooterCls}>
              <button className={btnSecondaryCls} onClick={handleCancel}>
                Cancelar
              </button>
              {(editingId ? pode.canEdit : pode.canCreate) && <button className={btnPrimaryCls} onClick={handleSave} disabled={saving}>
                {saving ? <Loader2 size={15} className="animate-spin" /> : null}
                Gravar Dados
              </button>}
            </div>
          </div>
        </Janela>
      )}

      {contatosModal.open && contatosModal.unidade && (
        <Janela aoFechar={closeContatosModal} className={modalOverlayCls}>
          <div className={modalBoxCls} style={{ width: "min(96vw, 1000px)", maxWidth: "1000px" }}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>Lista de Contatos - {contatosModal.unidade.identificacaoUnidade}</h2>
              <button aria-label="Fechar" onClick={closeContatosModal} className={iconBtnCls}>
                <X size={18} />
              </button>
            </div>

            <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">Contatos cadastrados</p>
                {pode.canEdit && <button onClick={openNovoContatoForm} className={btnPrimaryCls}>
                  <Plus size={16} /> Novo Contato
                </button>}
              </div>

              <div className="overflow-x-auto rounded-xl border border-gray-100 dark:border-gray-700">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 dark:bg-gray-700">
                    <tr>
                      <th className={thCls}>Nome do Contato</th>
                      <th className={thCls}>CPF</th>
                      <th className={thCls}>Celular</th>
                      <th className={thCls}>Telefone</th>
                      <th className={thCls}>Email</th>
                      <th className={thCls}>Tipo</th>
                      <th className={thIdCls}>ID</th>
                      <th className={thAcoesCls}>Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                    {contatosLoading ? (
                      <tr>
                        <td colSpan={8} className="text-center py-6">
                          <Loader2 className="animate-spin text-gray-400 mx-auto" size={22} />
                        </td>
                      </tr>
                    ) : contatos.length === 0 ? (
                      <ListaVazia comoLinha compacto colunas={8} titulo="Nenhum contato cadastrado" />
                    ) : (
                      contatos.map((c) => (
                        <tr key={c.id} className={trRowCls}>
                          <td className="px-3 py-3 text-sm font-medium text-gray-800 dark:text-white max-w-[150px] break-words align-top">{c.nomeContato}</td>
                          <td className={tdCls}>{c.cpf || "—"}</td>
                          <td className={tdCls}>{c.celular || "—"}</td>
                          <td className={tdCls}>{c.telefone || "—"}</td>
                          <td className="px-3 py-3 text-sm text-gray-500 dark:text-gray-400 max-w-[160px] break-all align-top">{c.email || "—"}</td>
                          <td className={tdCls}>{c.tipoContato || "—"}</td>
                          <td className={tdIdCls}><IdBadge id={c.id} /></td>
                          <td className={tdAcoesCls}>
                            <div className="flex items-center justify-center gap-1">
                              <button onClick={() => handleEditContato(c)} className={iconBtnCls} title="Editar contato">
                                <Pencil size={13} />
                              </button>
                              {pode.canEdit && <button onClick={() => handleRemoveContato(c)} className={iconBtnCls} title="Excluir contato">
                                <Trash2 size={13} />
                              </button>}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

            </div>

            <div className={modalFooterCls}>
              <button className={btnSecondaryCls} onClick={closeContatosModal}>
                Fechar
              </button>
            </div>
          </div>
        </Janela>
      )}

      {showContatoForm && contatosModal.unidade && (
        <Janela aoFechar={handleCancelEditContato} className="fixed inset-0 bg-black/50 z-janela flex items-center justify-center px-4">
          <div className={modalBoxCls} style={{ width: "min(96vw, 820px)", maxWidth: "820px" }}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>{editingContatoId == null ? "Novo Contato" : `Editando: ${contatoForm.nomeContato}`}</h2>
              <button aria-label="Fechar" onClick={handleCancelEditContato} className={iconBtnCls}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveContato} className="p-6 space-y-3 max-h-[75vh] overflow-y-auto">
              <div className="grid grid-cols-12 gap-3">
                <div className="col-span-6">
                  <label htmlFor="unidades-cobranca-nome-do-contato-2" className={labelCls}>Nome do Contato</label>
                  <input id="unidades-cobranca-nome-do-contato-2"
                    type="text"
                    className={inputCls}
                    placeholder="Nome do contato"
                    value={contatoForm.nomeContato}
                    onChange={(e) => setContatoForm({ ...contatoForm, nomeContato: e.target.value })}
                  />
                </div>
                <div className="col-span-3">
                  <label htmlFor="unidades-cobranca-cpf-2" className={labelCls}>CPF</label>
                  <input id="unidades-cobranca-cpf-2"
                    type="text"
                    className={inputCls}
                    placeholder="000.000.000-00"
                    value={contatoForm.cpf}
                    onChange={(e) => setContatoForm({ ...contatoForm, cpf: maskCpf(e.target.value) })}
                  />
                </div>
                <div className="col-span-3">
                  <label htmlFor="unidades-cobranca-tipo-de-contato-2" className={labelCls}>Tipo de Contato</label>
                  <select id="unidades-cobranca-tipo-de-contato-2"
                    className={selectCls}
                    value={contatoForm.tipoContato}
                    onChange={(e) => setContatoForm({ ...contatoForm, tipoContato: e.target.value })}
                  >
                    <option value="">-- Selecione --</option>
                    {TIPOS_CONTATO_UNIDADE.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-12 gap-3">
                <div className="col-span-2">
                  <label htmlFor="unidades-cobranca-cep-2" className={labelCls}>
                    CEP {cepContatoLoading && <span className="text-brand-500 normal-case text-3xs">buscando...</span>}
                  </label>
                  <input id="unidades-cobranca-cep-2"
                    type="text"
                    className={inputCls}
                    placeholder="00000-000"
                    value={contatoForm.cep}
                    onChange={(e) => setContatoForm({ ...contatoForm, cep: maskCep(e.target.value) })}
                    onBlur={(e) => buscarCepContato(e.target.value)}
                  />
                </div>
                <div className="col-span-7">
                  <label htmlFor="unidades-cobranca-endereco-2" className={labelCls}>Endereço</label>
                  <input id="unidades-cobranca-endereco-2"
                    type="text"
                    className={inputCls}
                    placeholder="Rua, Avenida..."
                    value={contatoForm.endereco}
                    onChange={(e) => setContatoForm({ ...contatoForm, endereco: e.target.value })}
                  />
                </div>
                <div className="col-span-3">
                  <label htmlFor="unidades-cobranca-numero-2" className={labelCls}>Número</label>
                  <input id="unidades-cobranca-numero-2"
                    type="text"
                    className={inputCls}
                    value={contatoForm.numero}
                    onChange={(e) => setContatoForm({ ...contatoForm, numero: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-12 gap-3">
                <div className="col-span-4">
                  <label htmlFor="unidades-cobranca-complemento-2" className={labelCls}>Complemento</label>
                  <input id="unidades-cobranca-complemento-2"
                    type="text"
                    className={inputCls}
                    placeholder="Apto, Sala..."
                    value={contatoForm.complemento}
                    onChange={(e) => setContatoForm({ ...contatoForm, complemento: e.target.value })}
                  />
                </div>
                <div className="col-span-4">
                  <label htmlFor="unidades-cobranca-bairro-2" className={labelCls}>Bairro</label>
                  <input id="unidades-cobranca-bairro-2"
                    type="text"
                    className={inputCls}
                    value={contatoForm.bairro}
                    onChange={(e) => setContatoForm({ ...contatoForm, bairro: e.target.value })}
                  />
                </div>
                <div className="col-span-3">
                  <label htmlFor="unidades-cobranca-cidade-2" className={labelCls}>Cidade</label>
                  <input id="unidades-cobranca-cidade-2"
                    type="text"
                    className={inputCls}
                    value={contatoForm.cidade}
                    onChange={(e) => setContatoForm({ ...contatoForm, cidade: e.target.value })}
                  />
                </div>
                <div className="col-span-1">
                  <label htmlFor="unidades-cobranca-uf-2" className={labelCls}>UF</label>
                  <select id="unidades-cobranca-uf-2"
                    className={selectCls}
                    value={contatoForm.uf}
                    onChange={(e) => setContatoForm({ ...contatoForm, uf: e.target.value })}
                  >
                    <option value="">UF</option>
                    {UF_ESTADOS.map((uf) => (
                      <option key={uf} value={uf}>{uf}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-12 gap-3">
                <div className="col-span-6">
                  <label htmlFor="unidades-cobranca-email-2" className={labelCls}>Email</label>
                  <input id="unidades-cobranca-email-2"
                    type="email"
                    className={inputCls}
                    placeholder="email@exemplo.com"
                    value={contatoForm.email}
                    onChange={(e) => setContatoForm({ ...contatoForm, email: e.target.value })}
                  />
                </div>
                <div className="col-span-3">
                  <label htmlFor="unidades-cobranca-telefone-2" className={labelCls}>Telefone</label>
                  <input id="unidades-cobranca-telefone-2"
                    type="text"
                    className={inputCls}
                    placeholder="(00) 0000-0000"
                    value={contatoForm.telefone}
                    onChange={(e) => setContatoForm({ ...contatoForm, telefone: maskPhone(e.target.value) })}
                  />
                </div>
                <div className="col-span-3">
                  <label htmlFor="unidades-cobranca-celular-2" className={labelCls}>Celular</label>
                  <input id="unidades-cobranca-celular-2"
                    type="text"
                    className={inputCls}
                    placeholder="(00) 00000-0000"
                    value={contatoForm.celular}
                    onChange={(e) => setContatoForm({ ...contatoForm, celular: maskPhone(e.target.value) })}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="unidades-cobranca-observacoes-2" className={labelCls}>Observações</label>
                <textarea id="unidades-cobranca-observacoes-2"
                  className={textareaCls}
                  placeholder="Observações sobre o contato"
                  value={contatoForm.observacoes}
                  onChange={(e) => setContatoForm({ ...contatoForm, observacoes: e.target.value })}
                />
              </div>
            </form>

            <div className={modalFooterCls}>
              <button type="button" onClick={handleCancelEditContato} className={btnSecondaryCls}>
                Cancelar
              </button>
              {pode.canEdit && <button type="submit" onClick={handleSaveContato} disabled={contatoSaving || !contatoForm.nomeContato.trim()} className={btnPrimaryCls}>
                {contatoSaving ? <Loader2 size={14} className="animate-spin" /> : editingContatoId == null ? <Plus size={14} /> : <Save size={14} />}
                {editingContatoId == null ? "Gravar" : "Atualizar"}
              </button>}
            </div>
          </div>
        </Janela>
      )}
    </div>
  );
}
