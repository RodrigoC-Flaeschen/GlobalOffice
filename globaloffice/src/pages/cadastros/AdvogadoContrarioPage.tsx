import { useState, useEffect, useMemo, useCallback } from "react";
import { Plus, Pencil, Trash2, Loader2, Search, X, Scale } from "lucide-react";
import {
  inputCls, labelCls, btnPrimaryCls, btnSecondaryCls, iconBtnCls,
  modalOverlayCls, modalHeaderCls, modalTitleCls, modalFooterCls,
  thCls, tdCls, trRowCls, tableCardCls, thIdCls, tdIdCls, thAcoesCls, tdAcoesCls,
  searchInputCls,
  maskCpf, maskPhone, maskCep, maskCnpj,
} from "../../styles/form";
import { api } from "../../services/api";
import { useToast } from "../../hooks/useToast";
import { usePagination } from "../../hooks/usePagination";
import { useConfirmDialog } from "../../hooks/useConfirmDialog";
import { Toast } from "../../components/common/Toast";
import { ConfirmDialog } from "../../components/common/ConfirmDialog";
import { Pagination } from "../../components/common/Pagination";
import { IdBadge } from "../../components/common/IdBadge";
import { DateInput } from "../../components/ui/DateInput";
import { Janela } from "../../components/ui/Janela";
import { EsqueletoTabela } from "../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../components/ui/ErroCarregamento";
import { ListaVazia } from "../../components/ui/ListaVazia";
import { useErrosCampos } from "../../hooks/useErrosCampos";
import { MensagemCampo } from "../../components/ui/MensagemCampo";
import { erroDocumento } from "../../utils/documento";
import { useOrdenacao } from "../../hooks/useOrdenacao";
import { ThOrdenavel } from "../../components/ui/ThOrdenavel";
import { useEstadoNaUrl } from "../../hooks/useEstadoNaUrl";
import { usePermission } from "../../hooks/usePermission";
import { ComCadastroRapido } from "../../components/common/CadastroRapidoTabela";
import { comItemNovo } from "../../components/common/cadastroRapido";

interface AdvContrario {
  id: number;
  nome: string;
  oab: string | null;
  cpf: string | null;
  rg: string | null;
  pessCep: string | null;
  pessEndereco: string | null;
  pessNumero: string | null;
  pessBairro: string | null;
  pessCidade: string | null;
  pessUf: string | null;
  pessEmail: string | null;
  pessTelefone: string | null;
  pessCelular: string | null;
  pessDataNascimento: string | null;
  commEscritorio: string | null;
  commCnpj: string | null;
  commCep: string | null;
  commEndereco: string | null;
  commNumero: string | null;
  commBairro: string | null;
  commCidade: string | null;
  commUf: string | null;
  commEmail: string | null;
  commTelefone: string | null;
  commCelular: string | null;
  especialidade: string | null;
  cidade: string | null;
  telefone: string | null;
  email: string | null;
}

interface TabelaItem { id: number; descricao: string; }

type Aba = "principal" | "pessoal" | "comercial";

const emptyForm = (): Omit<AdvContrario, "id"> => ({
  nome: "", oab: "", cpf: "", rg: "",
  pessCep: "", pessEndereco: "", pessNumero: "", pessBairro: "", pessCidade: "", pessUf: "",
  pessEmail: "", pessTelefone: "", pessCelular: "", pessDataNascimento: "",
  commEscritorio: "", commCnpj: "", commCep: "", commEndereco: "", commNumero: "",
  commBairro: "", commCidade: "", commUf: "", commEmail: "", commTelefone: "", commCelular: "",
  especialidade: "",
  cidade: "", telefone: "", email: "",
});

async function buscaCep(cep: string) {
  const raw = cep.replace(/\D/g, "");
  if (raw.length !== 8) return null;
  try {
    const r = await fetch(`https://viacep.com.br/ws/${raw}/json/`);
    const d = await r.json();
    if (d.erro) return null;
    return d;
  } catch { return null; }
}

export default function AdvogadoContrarioPage() {
  const pode = usePermission("advogado-contrario");
  const [items, setItems] = useState<AdvContrario[]>([]);
  const [loading, setLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdvContrario | null>(null);
  const [form, setForm] = useState(emptyForm());
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  // Erros de preenchimento aparecem junto do campo (borda em destaque e cursor no campo).
  const campos = useErrosCampos();
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");
  const [aba, setAba] = useState<Aba>("principal");
  const [especialidadesOpts, setEspecialidadesOpts] = useState<TabelaItem[]>([]);
  const { toast, showToast } = useToast();
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();

  const load = useCallback(async () => {
    setLoading(true);
    setErroCarga(false);
    try {
      const res = await api.get("/v1/cadastros/advogados-contrarios");
      const data = res.data?.data?.data ?? res.data?.data ?? res.data ?? [];
      setItems(Array.isArray(data) ? data : []);
    } catch {
      setItems([]);
      setErroCarga(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    api.get("/v1/tabelas/especialidades-advogados").then(r => {
      const d = r.data?.data?.data ?? r.data?.data ?? r.data ?? [];
      setEspecialidadesOpts(Array.isArray(d) ? d : []);
    }).catch(() => {});
  }, [load]);

  const filtered = useMemo(() => {
    if (!busca.trim()) return items;
    const q = busca.toLowerCase();
    return items.filter(i =>
      i.nome.toLowerCase().includes(q) ||
      (i.oab ?? "").toLowerCase().includes(q) ||
      (i.cpf ?? "").toLowerCase().includes(q) ||
      (i.pessCidade ?? i.cidade ?? "").toLowerCase().includes(q) ||
      String(i.id).includes(q)
    );
  }, [items, busca]);

  const ordem = useOrdenacao(filtered);
  const { page, setPage, totalPages, paginatedItems, total, pageSize } = usePagination(ordem.itens, undefined, { naUrl: true });

  const setF = (field: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setForm(prev => ({ ...prev, [field]: e.target.value }));

  const setMasked = (field: keyof typeof form, mask: (v: string) => string) =>
    (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm(prev => ({ ...prev, [field]: mask(e.target.value) }));

  const openNew = () => {
    setEditing(null);
    setForm(emptyForm());
    setFormError(""); campos.limparTodos();
    setAba("principal");
    setModalOpen(true);
  };

  const openEdit = (item: AdvContrario) => {
    setEditing(item);
    setForm({
      nome: item.nome ?? "",
      oab: item.oab ?? "",
      cpf: item.cpf ?? "",
      rg: item.rg ?? "",
      pessCep: item.pessCep ?? "",
      pessEndereco: item.pessEndereco ?? "",
      pessNumero: item.pessNumero ?? "",
      pessBairro: item.pessBairro ?? "",
      pessCidade: item.pessCidade ?? "",
      pessUf: item.pessUf ?? "",
      pessEmail: item.pessEmail ?? "",
      pessTelefone: item.pessTelefone ?? "",
      pessCelular: item.pessCelular ?? "",
      pessDataNascimento: item.pessDataNascimento ?? "",
      commEscritorio: item.commEscritorio ?? "",
      commCnpj: item.commCnpj ?? "",
      commCep: item.commCep ?? "",
      commEndereco: item.commEndereco ?? "",
      commNumero: item.commNumero ?? "",
      commBairro: item.commBairro ?? "",
      commCidade: item.commCidade ?? "",
      commUf: item.commUf ?? "",
      commEmail: item.commEmail ?? "",
      commTelefone: item.commTelefone ?? "",
      commCelular: item.commCelular ?? "",
      especialidade: item.especialidade ?? "",
      cidade: item.cidade ?? "",
      telefone: item.telefone ?? "",
      email: item.email ?? "",
    });
    setFormError(""); campos.limparTodos();
    setAba("principal");
    setModalOpen(true);
  };

  const closeModal = () => setModalOpen(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nome.trim()) { campos.marcar("nome", "Nome é obrigatório."); setAba("principal"); return; }
    // CPF e CNPJ com o dígito conferido, como no Cadastro de Pessoas.
    const erroCpf = erroDocumento(form.cpf, "cpf");
    if (erroCpf) { setAba("principal"); campos.marcar("cpf", erroCpf); return; }
    const erroCnpj = erroDocumento(form.commCnpj, "cnpj");
    if (erroCnpj) { setAba("comercial"); campos.marcar("commCnpj", erroCnpj); return; }
    setSaving(true); setFormError(""); campos.limparTodos();
    try {
      const payload = {
        ...form,
        nome: form.nome.trim(),
        pessDataNascimento: form.pessDataNascimento || null,
        oab: form.oab || null,
        cpf: form.cpf || null,
        rg: form.rg || null,
        especialidade: form.especialidade || null,
      };
      if (editing) {
        await api.put(`/v1/cadastros/advogados-contrarios/${editing.id}`, payload);
        showToast("success", "Registro atualizado com sucesso!");
      } else {
        await api.post("/v1/cadastros/advogados-contrarios", payload);
        showToast("success", "Registro cadastrado com sucesso!");
      }
      closeModal(); load();
    } catch (err: any) {
      const msg = err?.response?.data?.message ?? "Erro ao salvar.";
      setFormError(Array.isArray(msg) ? msg.join(", ") : msg);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (item: AdvContrario) => {
    askConfirm({
      message: `Excluir "${item.nome}"?`,
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.delete(`/v1/cadastros/advogados-contrarios/${item.id}`);
            showToast("success", "Registro excluído com sucesso!");
            load();
          } catch {
            showToast("error", "Erro ao excluir. Tente novamente.");
          }
        } finally {
          closeDialog();
        }
      },
    });
  };

  const handlePessCepBlur = async () => {
    const d = await buscaCep(form.pessCep ?? "");
    if (d) setForm(prev => ({
      ...prev,
      pessEndereco: d.logradouro ?? prev.pessEndereco,
      pessBairro: d.bairro ?? prev.pessBairro,
      pessCidade: d.localidade ?? prev.pessCidade,
      pessUf: d.uf ?? prev.pessUf,
    }));
  };

  const handleCommCepBlur = async () => {
    const d = await buscaCep(form.commCep ?? "");
    if (d) setForm(prev => ({
      ...prev,
      commEndereco: d.logradouro ?? prev.commEndereco,
      commBairro: d.bairro ?? prev.commBairro,
      commCidade: d.localidade ?? prev.commCidade,
      commUf: d.uf ?? prev.commUf,
    }));
  };

  const abaCls = (a: Aba) =>
    `px-4 py-2 text-sm font-medium border-b-2 transition-colors ${aba === a
      ? "border-brand-600 text-brand-600"
      : "border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"}`;

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <ConfirmDialog open={dialog.open} title={dialog.title} message={dialog.message} confirmLabel={dialog.confirmLabel} variant={dialog.variant} onConfirm={dialog.onConfirm} onCancel={closeDialog} />

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">Advogado Contrário</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{items.length} {items.length === 1 ? "registro" : "registros"}</p>
        </div>
        {pode.canCreate && <button onClick={openNew} className={btnPrimaryCls}><Plus size={16} /> Novo</button>}
      </div>

      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input type="text" placeholder="Pesquisar por nome, OAB, CPF, cidade..." value={busca} onChange={e => setBusca(e.target.value)} className={searchInputCls} />
        {busca && <button aria-label="Limpar" onClick={() => setBusca("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"><X size={13} /></button>}
      </div>

      <div className={tableCardCls}>
        {loading ? (
          <EsqueletoTabela colunas={6} />
        ) : erroCarga ? (
          <ErroCarregamento aoTentarDeNovo={() => load()} />
        ) : items.length === 0 ? (
          <ListaVazia icone={<Scale size={36} strokeWidth={1.5} />} titulo="Nenhum registro cadastrado" acao={pode.canCreate ? { rotulo: "Cadastrar registro", aoClicar: openNew } : undefined} />
        ) : filtered.length === 0 ? (
          <ListaVazia icone={<Search size={36} strokeWidth={1.5} />} titulo={`Nenhum resultado para "${busca}"`} descricao="Confira a grafia ou tente outro termo." acao={{ rotulo: "Limpar busca", aoClicar: () => setBusca("") }} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  <ThOrdenavel ordem={ordem} campo="nome" className={thCls}>Nome</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="oab" className={thCls}>OAB</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="pessCelular" className={thCls}>Celular</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="pessEmail" className={thCls}>Email</ThOrdenavel>
                  <th className={thIdCls}>ID</th>
                  <th className={thAcoesCls}>Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {paginatedItems.map(item => (
                  <tr key={item.id} className={trRowCls}>
                    <td className={`${tdCls} font-medium text-gray-800 dark:text-white`}>{item.nome}</td>
                    <td className={tdCls}>{item.oab ?? "—"}</td>
                    <td className={tdCls}>{item.pessCelular ?? "—"}</td>
                    <td className={tdCls}>{item.pessEmail ?? item.email ?? "—"}</td>
                    <td className={tdIdCls}><IdBadge id={item.id} /></td>
                    <td className={tdAcoesCls}>
                      <div className="flex items-center justify-center gap-1">
                        <button onClick={() => openEdit(item)} className={iconBtnCls} title="Editar"><Pencil size={15} /></button>
                        {pode.canDelete && <button onClick={() => handleDelete(item)} className={iconBtnCls} title="Excluir"><Trash2 size={15} /></button>}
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

      {/* ── Modal ─────────────────────────────────────────────────────────── */}
      {modalOpen && (
        <Janela aoFechar={closeModal} className={modalOverlayCls}>
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-xl flex flex-col"
            style={{ width: "min(96vw, 860px)", maxHeight: "calc(100vh - 48px)" }}>

            {/* Header */}
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>{editing ? "Editar Advogado Contrário" : "Novo Advogado Contrário"}</h2>
              <button aria-label="Fechar" onClick={closeModal} className={iconBtnCls}><X size={18} /></button>
            </div>

            {/* Abas */}
            <div className="flex border-b border-gray-200 dark:border-gray-700 px-6">
              <button type="button" onClick={() => setAba("principal")} className={abaCls("principal")}>Principal</button>
              <button type="button" onClick={() => setAba("pessoal")} className={abaCls("pessoal")}>Pessoal</button>
              <button type="button" onClick={() => setAba("comercial")} className={abaCls("comercial")}>Comercial</button>
            </div>

            <form onSubmit={handleSave} className="flex flex-col flex-1 overflow-hidden">
              <div className="flex-1 overflow-y-auto p-6">

                {/* ── Aba Principal ─────────────────────────────────────── */}
                {aba === "principal" && (
                  <div className="space-y-4">
                    {/* Nome | OAB | CPF | RG */}
                    <div className="grid grid-cols-12 gap-3">
                      <div className="col-span-5">
                        <label htmlFor="advogado-contrario-nome" className={labelCls}>Nome</label>
                        <input id="advogado-contrario-nome" value={form.nome} onChange={setF("nome")} placeholder="Nome completo" {...campos.props("nome")} className={campos.cls("nome", inputCls)} />
                        <MensagemCampo campos={campos} nome="nome" />
                      </div>
                      <div className="col-span-2">
                        <label htmlFor="advogado-contrario-oab" className={labelCls}>OAB</label>
                        <input id="advogado-contrario-oab" value={form.oab ?? ""} onChange={setF("oab")} placeholder="SP123456" className={inputCls} />
                      </div>
                      <div className="col-span-3">
                        <label htmlFor="advogado-contrario-cpf" className={labelCls}>CPF</label>
                        <input id="advogado-contrario-cpf" value={form.cpf ?? ""} onChange={setMasked("cpf", maskCpf)} placeholder="000.000.000-00" {...campos.props("cpf")} onBlur={() => campos.avisar("cpf", erroDocumento(form.cpf, "cpf"))} className={campos.cls("cpf", inputCls)} />
                        <MensagemCampo campos={campos} nome="cpf" />
                      </div>
                      <div className="col-span-2">
                        <label htmlFor="advogado-contrario-rg" className={labelCls}>RG</label>
                        <input id="advogado-contrario-rg" value={form.rg ?? ""} onChange={setF("rg")} placeholder="RG" className={inputCls} />
                      </div>
                    </div>

                    {/* Informações Adicionais */}
                    <div className="text-xs font-semibold text-gray-400 uppercase tracking-wider pb-1 border-b border-gray-100 dark:border-gray-700 mt-2">
                      Informações Adicionais
                    </div>
                    <div className="w-80">
                      <label htmlFor="advogado-contrario-especialidade" className={labelCls}>Especialidade</label>
                      <ComCadastroRapido tipo="especialidades-advogados" nomeItem="especialidade de advogado" aoCriar={(i) => { setEspecialidadesOpts((l) => comItemNovo(l, i)); setForm((prev) => ({ ...prev, especialidade: i.descricao })); }}>
                        <select id="advogado-contrario-especialidade" value={form.especialidade ?? ""} onChange={setF("especialidade")} className={inputCls}>
                          <option value="">— Selecione —</option>
                          {especialidadesOpts.map(e => (
                            <option key={e.id} value={e.descricao}>{e.descricao}</option>
                          ))}
                        </select>
                      </ComCadastroRapido>
                    </div>
                  </div>
                )}

                {/* ── Aba Pessoal ───────────────────────────────────────── */}
                {aba === "pessoal" && (
                  <div className="space-y-4">
                    {/* Endereço */}
                    <div className="text-xs font-semibold text-gray-400 uppercase tracking-wider pb-1 border-b border-gray-100 dark:border-gray-700">
                      Endereço
                    </div>

                    {/* CEP | Endereço | Número */}
                    <div className="flex gap-3">
                      <div className="w-32">
                        <label htmlFor="advogado-contrario-cep" className={labelCls}>CEP</label>
                        <input id="advogado-contrario-cep"
                          value={form.pessCep ?? ""}
                          onChange={setMasked("pessCep", maskCep)}
                          onBlur={handlePessCepBlur}
                          placeholder="00000-000"
                          className={inputCls}
                        />
                      </div>
                      <div className="flex-1">
                        <label htmlFor="advogado-contrario-endereco" className={labelCls}>Endereço</label>
                        <input id="advogado-contrario-endereco" value={form.pessEndereco ?? ""} onChange={setF("pessEndereco")} placeholder="Rua, Avenida..." className={inputCls} />
                      </div>
                      <div className="w-20">
                        <label htmlFor="advogado-contrario-numero" className={labelCls}>Número</label>
                        <input id="advogado-contrario-numero" value={form.pessNumero ?? ""} onChange={setF("pessNumero")} placeholder="Nº" className={inputCls} />
                      </div>
                    </div>

                    {/* Bairro | Cidade | UF */}
                    <div className="flex gap-3">
                      <div className="flex-1">
                        <label htmlFor="advogado-contrario-bairro" className={labelCls}>Bairro</label>
                        <input id="advogado-contrario-bairro" value={form.pessBairro ?? ""} onChange={setF("pessBairro")} placeholder="Bairro" className={inputCls} />
                      </div>
                      <div className="flex-1">
                        <label htmlFor="advogado-contrario-cidade" className={labelCls}>Cidade</label>
                        <input id="advogado-contrario-cidade" value={form.pessCidade ?? ""} onChange={setF("pessCidade")} placeholder="Cidade" className={inputCls} />
                      </div>
                      <div className="w-20">
                        <label htmlFor="advogado-contrario-uf" className={labelCls}>UF</label>
                        <input id="advogado-contrario-uf" value={form.pessUf ?? ""} onChange={setF("pessUf")} placeholder="UF" maxLength={2} className={inputCls} />
                      </div>
                    </div>

                    {/* Contato */}
                    <div className="text-xs font-semibold text-gray-400 uppercase tracking-wider pb-1 border-b border-gray-100 dark:border-gray-700 mt-2">
                      Contato
                    </div>

                    {/* Email */}
                    <div>
                      <label htmlFor="advogado-contrario-email" className={labelCls}>Email</label>
                      <input id="advogado-contrario-email" type="email" value={form.pessEmail ?? ""} onChange={setF("pessEmail")} placeholder="email@exemplo.com" className={inputCls} />
                    </div>

                    {/* Data de Nascimento */}
                    <div className="w-48">
                      <label htmlFor="advogado-contrario-data-de-nascimento" className={labelCls}>Data de Nascimento</label>
                      <DateInput id="advogado-contrario-data-de-nascimento"
                        value={form.pessDataNascimento ?? ""}
                        onChange={e => setForm(prev => ({ ...prev, pessDataNascimento: e.target.value }))}
                      />
                    </div>

                    {/* Telefone | Celular */}
                    <div className="flex gap-3">
                      <div className="w-48">
                        <label htmlFor="advogado-contrario-telefone" className={labelCls}>Telefone</label>
                        <input id="advogado-contrario-telefone"
                          value={form.pessTelefone ?? ""}
                          onChange={setMasked("pessTelefone", maskPhone)}
                          placeholder="(00) 0000-0000"
                          className={inputCls}
                        />
                      </div>
                      <div className="w-48">
                        <label htmlFor="advogado-contrario-celular" className={labelCls}>Celular</label>
                        <input id="advogado-contrario-celular"
                          value={form.pessCelular ?? ""}
                          onChange={setMasked("pessCelular", maskPhone)}
                          placeholder="(00) 00000-0000"
                          className={inputCls}
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* ── Aba Comercial ─────────────────────────────────────── */}
                {aba === "comercial" && (
                  <div className="space-y-4">
                    {/* Escritório | CNPJ */}
                    <div className="flex gap-3">
                      <div className="flex-1">
                        <label htmlFor="advogado-contrario-escritorio" className={labelCls}>Escritório</label>
                        <input id="advogado-contrario-escritorio" value={form.commEscritorio ?? ""} onChange={setF("commEscritorio")} placeholder="Nome do escritório" className={inputCls} />
                      </div>
                      <div className="w-48">
                        <label htmlFor="advogado-contrario-cnpj" className={labelCls}>CNPJ</label>
                        <input id="advogado-contrario-cnpj"
                          value={form.commCnpj ?? ""}
                          onChange={setMasked("commCnpj", maskCnpj)}
                          placeholder="00.000.000/0000-00"
                          {...campos.props("commCnpj")}
                          onBlur={() => campos.avisar("commCnpj", erroDocumento(form.commCnpj, "cnpj"))}
                          className={campos.cls("commCnpj", inputCls)}
                        />
                        <MensagemCampo campos={campos} nome="commCnpj" />
                      </div>
                    </div>

                    {/* Endereço */}
                    <div className="text-xs font-semibold text-gray-400 uppercase tracking-wider pb-1 border-b border-gray-100 dark:border-gray-700">
                      Endereço
                    </div>

                    {/* CEP | Endereço | Número */}
                    <div className="flex gap-3">
                      <div className="w-32">
                        <label htmlFor="advogado-contrario-cep-2" className={labelCls}>CEP</label>
                        <input id="advogado-contrario-cep-2"
                          value={form.commCep ?? ""}
                          onChange={setMasked("commCep", maskCep)}
                          onBlur={handleCommCepBlur}
                          placeholder="00000-000"
                          className={inputCls}
                        />
                      </div>
                      <div className="flex-1">
                        <label htmlFor="advogado-contrario-endereco-2" className={labelCls}>Endereço</label>
                        <input id="advogado-contrario-endereco-2" value={form.commEndereco ?? ""} onChange={setF("commEndereco")} placeholder="Rua, Avenida..." className={inputCls} />
                      </div>
                      <div className="w-20">
                        <label htmlFor="advogado-contrario-numero-2" className={labelCls}>Número</label>
                        <input id="advogado-contrario-numero-2" value={form.commNumero ?? ""} onChange={setF("commNumero")} placeholder="Nº" className={inputCls} />
                      </div>
                    </div>

                    {/* Bairro | Cidade | UF */}
                    <div className="flex gap-3">
                      <div className="flex-1">
                        <label htmlFor="advogado-contrario-bairro-2" className={labelCls}>Bairro</label>
                        <input id="advogado-contrario-bairro-2" value={form.commBairro ?? ""} onChange={setF("commBairro")} placeholder="Bairro" className={inputCls} />
                      </div>
                      <div className="flex-1">
                        <label htmlFor="advogado-contrario-cidade-2" className={labelCls}>Cidade</label>
                        <input id="advogado-contrario-cidade-2" value={form.commCidade ?? ""} onChange={setF("commCidade")} placeholder="Cidade" className={inputCls} />
                      </div>
                      <div className="w-20">
                        <label htmlFor="advogado-contrario-uf-2" className={labelCls}>UF</label>
                        <input id="advogado-contrario-uf-2" value={form.commUf ?? ""} onChange={setF("commUf")} placeholder="UF" maxLength={2} className={inputCls} />
                      </div>
                    </div>

                    {/* Contato */}
                    <div className="text-xs font-semibold text-gray-400 uppercase tracking-wider pb-1 border-b border-gray-100 dark:border-gray-700 mt-2">
                      Contato
                    </div>

                    {/* Email | Telefone | Celular */}
                    <div className="flex gap-3">
                      <div className="flex-1">
                        <label htmlFor="advogado-contrario-email-2" className={labelCls}>Email</label>
                        <input id="advogado-contrario-email-2" type="email" value={form.commEmail ?? ""} onChange={setF("commEmail")} placeholder="email@exemplo.com" className={inputCls} />
                      </div>
                      <div className="w-48">
                        <label htmlFor="advogado-contrario-telefone-2" className={labelCls}>Telefone</label>
                        <input id="advogado-contrario-telefone-2"
                          value={form.commTelefone ?? ""}
                          onChange={setMasked("commTelefone", maskPhone)}
                          placeholder="(00) 0000-0000"
                          className={inputCls}
                        />
                      </div>
                      <div className="w-48">
                        <label htmlFor="advogado-contrario-celular-2" className={labelCls}>Celular</label>
                        <input id="advogado-contrario-celular-2"
                          value={form.commCelular ?? ""}
                          onChange={setMasked("commCelular", maskPhone)}
                          placeholder="(00) 00000-0000"
                          className={inputCls}
                        />
                      </div>
                    </div>
                  </div>
                )}

                {formError && <p className="text-xs text-red-500 mt-3">{formError}</p>}
              </div>

              <div className={modalFooterCls}>
                <button type="button" onClick={closeModal} className={btnSecondaryCls}>Cancelar</button>
                {(editing ? pode.canEdit : pode.canCreate) && <button type="submit" disabled={saving} className={btnPrimaryCls}>
                  {saving ? <Loader2 size={15} className="animate-spin" /> : null}
                  Gravar
                </button>}
              </div>
            </form>
          </div>
        </Janela>
      )}
    </div>
  );
}
