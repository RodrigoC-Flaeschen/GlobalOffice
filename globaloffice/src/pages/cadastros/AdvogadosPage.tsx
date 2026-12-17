import { useState, useEffect, useMemo, useCallback } from "react";
import { Plus, Pencil, Trash2, Loader2, Search, X, Users, CalendarClock, FileSearch } from "lucide-react";
import {
  inputCls, labelCls, btnPrimaryCls, btnSecondaryCls, iconBtnCls,
  modalOverlayCls, modalHeaderCls, modalTitleCls, modalFooterCls,
  thCls, tdCls, trRowCls, tableCardCls, thIdCls, tdIdCls, thAcoesCls, tdAcoesCls,
  searchInputCls,
  maskCpf, maskCnpj, maskPhone, maskCep, 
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

interface Advogado {
  id: number;
  nome: string;
  oab: string | null;
  oabAdicionais: string | null;
  cpf: string | null;
  rg: string | null;
  sigla: string | null;
  receberEmailNotif: boolean;
  tipoNotif: string | null;
  emailNotif: string | null;
  pessCep: string | null;
  pessEndereco: string | null;
  pessNumero: string | null;
  pessBairro: string | null;
  pessCidade: string | null;
  pessUf: string | null;
  pessReferencia: string | null;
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
  area: string | null;
  classificacao: string | null;
  especialidades: string | null;
  usuariosVinculados: string | null;
  valorHora: number | null;
}

interface TabelaItem { id: number; descricao: string; }
interface UserItem { id: string; nome: string; }

type Aba = "principal" | "pessoal" | "comercial";

const emptyForm = (): Omit<Advogado, "id"> => ({
  nome: "", oab: "", oabAdicionais: "", cpf: "", rg: "", sigla: "",
  receberEmailNotif: false, tipoNotif: "todos", emailNotif: "",
  pessCep: "", pessEndereco: "", pessNumero: "", pessBairro: "",
  pessCidade: "", pessUf: "", pessReferencia: "", pessEmail: "",
  pessTelefone: "", pessCelular: "", pessDataNascimento: "",
  commEscritorio: "", commCnpj: "", commCep: "", commEndereco: "",
  commNumero: "", commBairro: "", commCidade: "", commUf: "",
  commEmail: "", commTelefone: "", commCelular: "",
  area: "", classificacao: "", especialidades: "",
  usuariosVinculados: null, valorHora: null,
});

const parseBool = (v: unknown): boolean => v === true || v === "true" || v === 1;
const parseUsuarioId = (v: string | null): string => {
  if (!v) return "";
  try { const arr = JSON.parse(v); return Array.isArray(arr) ? (arr[0] ?? "") : v; } catch { return v; }
};
const parseEspecialidades = (v: string | null): string[] => {
  if (!v) return [];
  try { return JSON.parse(v); } catch { return v.split(",").map(s => s.trim()).filter(Boolean); }
};

export default function AdvogadosPage() {
  const pode = usePermission("advogados");
  const [items, setItems] = useState<Advogado[]>([]);
  const [loading, setLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Advogado | null>(null);
  const [form, setForm] = useState(emptyForm());
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  // Erros de preenchimento aparecem junto do campo (borda em destaque e cursor no campo).
  const campos = useErrosCampos();
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");
  const [aba, setAba] = useState<Aba>("principal");
  const [cepLoadingPess, setCepLoadingPess] = useState(false);
  const [cepLoadingComm, setCepLoadingComm] = useState(false);

  // listas de selects
  const [areas, setAreas] = useState<TabelaItem[]>([]);
  const [classificacoes, setClassificacoes] = useState<TabelaItem[]>([]);
  const [especialidadesOpts, setEspecialidadesOpts] = useState<TabelaItem[]>([]);
  const [usuarios, setUsuarios] = useState<UserItem[]>([]);
  const [especialidadesSel, setEspecialidadesSel] = useState<string[]>([]);

  const { toast, showToast } = useToast();
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();

  const load = useCallback(async () => {
    setLoading(true);
    setErroCarga(false);
    try {
      const res = await api.get("/v1/cadastros/advogados");
      setItems(Array.isArray(res.data) ? res.data : res.data.data ?? []);
    } catch { setItems([]); setErroCarga(true); } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  // carregar selects uma vez
  useEffect(() => {
    api.get("/v1/tabelas/areas").then(r => {
      const d = r.data?.data ?? r.data ?? [];
      setAreas(Array.isArray(d) ? d : []);
    }).catch(() => {});
    api.get("/v1/tabelas/class-advogados").then(r => {
      const d = r.data?.data ?? r.data ?? [];
      setClassificacoes(Array.isArray(d) ? d : []);
    }).catch(() => {});
    api.get("/v1/tabelas/especialidades-advogados").then(r => {
      const d = r.data?.data ?? r.data ?? [];
      setEspecialidadesOpts(Array.isArray(d) ? d : []);
    }).catch(() => {});
    api.get("/v1/users?page=1&limit=100").then(r => {
      const lista = r.data?.data?.data ?? r.data?.data ?? r.data ?? [];
      setUsuarios(Array.isArray(lista) ? lista : []);
    }).catch(() => {});
  }, []);

  const filtered = useMemo(() => {
    if (!busca.trim()) return items;
    const q = busca.toLowerCase();
    return items.filter(i =>
      i.nome.toLowerCase().includes(q) ||
      (i.oab ?? "").toLowerCase().includes(q) ||
      (i.oabAdicionais ?? "").toLowerCase().includes(q) ||
      (i.pessEmail ?? "").toLowerCase().includes(q) ||
      (i.pessCelular ?? "").toLowerCase().includes(q) ||
      String(i.id).includes(q)
    );
  }, [items, busca]);

  const ordem = useOrdenacao(filtered);
  const { page, setPage, totalPages, paginatedItems, total, pageSize } = usePagination(ordem.itens, undefined, { naUrl: true });

  const setF = (field: keyof ReturnType<typeof emptyForm>) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setForm(prev => ({ ...prev, [field]: e.target.value }));

  const setMasked = (field: keyof ReturnType<typeof emptyForm>, fn: (v: string) => string) =>
    (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm(prev => ({ ...prev, [field]: fn(e.target.value) }));

  const buscarCepPess = async (cep: string) => {
    const d = cep.replace(/\D/g, "");
    if (d.length !== 8) return;
    setCepLoadingPess(true);
    try {
      const r = await fetch(`https://viacep.com.br/ws/${d}/json/`);
      if (r.ok) {
        const data = await r.json();
        if (!data.erro) setForm(prev => ({
          ...prev,
          pessEndereco: data.logradouro || prev.pessEndereco,
          pessBairro: data.bairro || prev.pessBairro,
          pessCidade: data.localidade || prev.pessCidade,
          pessUf: data.uf || prev.pessUf,
        }));
      }
    } catch { } finally { setCepLoadingPess(false); }
  };

  const buscarCepComm = async (cep: string) => {
    const d = cep.replace(/\D/g, "");
    if (d.length !== 8) return;
    setCepLoadingComm(true);
    try {
      const r = await fetch(`https://viacep.com.br/ws/${d}/json/`);
      if (r.ok) {
        const data = await r.json();
        if (!data.erro) setForm(prev => ({
          ...prev,
          commEndereco: data.logradouro || prev.commEndereco,
          commBairro: data.bairro || prev.commBairro,
          commCidade: data.localidade || prev.commCidade,
          commUf: data.uf || prev.commUf,
        }));
      }
    } catch { } finally { setCepLoadingComm(false); }
  };

  const openNew = () => {
    setEditing(null); setForm(emptyForm()); setEspecialidadesSel([]);
    setFormError(""); campos.limparTodos(); setAba("principal"); setModalOpen(true);
  };

  const openEdit = (item: Advogado) => {
    setEditing(item);
    setForm({
      nome: item.nome,
      oab: item.oab ?? "",
      oabAdicionais: item.oabAdicionais ?? "",
      cpf: item.cpf ?? "",
      rg: item.rg ?? "",
      sigla: item.sigla ?? "",
      receberEmailNotif: parseBool(item.receberEmailNotif),
      tipoNotif: item.tipoNotif ?? "todos",
      emailNotif: item.emailNotif ?? "",
      pessCep: item.pessCep ?? "",
      pessEndereco: item.pessEndereco ?? "",
      pessNumero: item.pessNumero ?? "",
      pessBairro: item.pessBairro ?? "",
      pessCidade: item.pessCidade ?? "",
      pessUf: item.pessUf ?? "",
      pessReferencia: item.pessReferencia ?? "",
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
      area: item.area ?? "",
      classificacao: item.classificacao ?? "",
      especialidades: item.especialidades ?? "",
      usuariosVinculados: parseUsuarioId(item.usuariosVinculados),
      valorHora: item.valorHora != null ? (Number(item.valorHora).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) as unknown as number) : null,
    });
    setEspecialidadesSel(parseEspecialidades(item.especialidades));
    setFormError(""); campos.limparTodos(); setAba("principal"); setModalOpen(true);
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
    const payload = {
      ...form,
      nome: form.nome.trim(),
      oabAdicionais: form.oabAdicionais?.trim() || null,
      especialidades: especialidadesSel.length ? JSON.stringify(especialidadesSel) : null,
      usuariosVinculados: form.usuariosVinculados || null,
      pessDataNascimento: form.pessDataNascimento || null,
      valorHora: form.valorHora ? Number(String(form.valorHora).replace(/\./g, "").replace(",", ".")) : null,
    };
    try {
      if (editing) {
        await api.put(`/v1/cadastros/advogados/${editing.id}`, payload);
        showToast("success", "Advogado atualizado com sucesso!");
      } else {
        await api.post("/v1/cadastros/advogados", payload);
        showToast("success", "Advogado cadastrado com sucesso!");
      }
      closeModal(); load();
    } catch (err: any) {
      const msg = err?.response?.data?.message ?? "Erro ao salvar.";
      setFormError(Array.isArray(msg) ? msg.join(", ") : msg);
    } finally { setSaving(false); }
  };

  const handleDelete = (item: Advogado) => {
    askConfirm({
      message: `Excluir advogado "${item.nome}"?`,
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.delete(`/v1/cadastros/advogados/${item.id}`);
            showToast("success", "Advogado excluído com sucesso!");
            load();
          } catch { showToast("error", "Erro ao excluir. Tente novamente."); }
        } finally {
          closeDialog();
        }
      },
    });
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
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">Advogados</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{items.length} {items.length === 1 ? "registro" : "registros"}</p>
        </div>
        {pode.canCreate && <button onClick={openNew} className={btnPrimaryCls}><Plus size={16} /> Novo</button>}
      </div>

      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input type="text" placeholder="Pesquisar por nome, OAB, email, celular..." value={busca} onChange={e => setBusca(e.target.value)} className={searchInputCls} />
        {busca && <button aria-label="Limpar" onClick={() => setBusca("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"><X size={13} /></button>}
      </div>

      <div className={tableCardCls}>
        {loading ? (
          <EsqueletoTabela colunas={6} />
        ) : erroCarga ? (
          <ErroCarregamento aoTentarDeNovo={() => load()} />
        ) : items.length === 0 ? (
          <ListaVazia icone={<Users size={36} strokeWidth={1.5} />} titulo="Nenhum advogado cadastrado" acao={pode.canCreate ? { rotulo: "Cadastrar advogado", aoClicar: openNew } : undefined} />
        ) : filtered.length === 0 ? (
          <ListaVazia icone={<Search size={36} strokeWidth={1.5} />} titulo={`Nenhum resultado para "${busca}"`} descricao="Confira a grafia ou tente outro termo." acao={{ rotulo: "Limpar busca", aoClicar: () => setBusca("") }} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  <ThOrdenavel ordem={ordem} campo="nome" className={thCls}>Nome</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="oab" className={thCls}>OAB</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="pessEmail" className={thCls}>Email</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="pessCelular" className={thCls}>Celular</ThOrdenavel>
                  <th className={thIdCls}>ID</th>
                  <th className={thAcoesCls}>Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {paginatedItems.map(item => (
                  <tr key={item.id} className={trRowCls}>
                    <td className={`${tdCls} font-medium text-gray-800 dark:text-white`}>{item.nome}</td>
                    <td className={tdCls}>{item.oab ?? "—"}</td>
                    <td className={tdCls}>{item.pessEmail ?? "—"}</td>
                    <td className={tdCls}>{item.pessCelular ?? "—"}</td>
                    <td className={tdIdCls}><IdBadge id={item.id} /></td>
                    <td className={tdAcoesCls}>
                      <div className="flex items-center justify-center gap-1">
                        <button onClick={() => openEdit(item)} className={iconBtnCls} title="Editar"><Pencil size={15} /></button>
                        {pode.canDelete && <button onClick={() => handleDelete(item)} className={iconBtnCls} title="Excluir"><Trash2 size={15} /></button>}
                        <button className={iconBtnCls} title="Definir Grade de Horário para Atendimento"><CalendarClock size={15} /></button>
                        <button className={iconBtnCls} title="Captura e Cadastro de Processos do Advogado"><FileSearch size={15} /></button>
                        <button className="whitespace-nowrap px-2.5 py-1 rounded-lg text-xs font-semibold bg-brand-600 hover:bg-brand-700 text-white transition-colors">Adesão QualiJUR</button>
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
              <h2 className={modalTitleCls}>{editing ? "Editar Advogado" : "Novo Advogado"}</h2>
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
                  <div className="grid grid-cols-2 gap-4">
                    {/* Nome, OAB, CPF, RG e Sigla na mesma linha */}
                    <div className="col-span-2 grid grid-cols-12 gap-3">
                      <div className="col-span-5">
                        <label htmlFor="advogados-nome" className={labelCls}>Nome</label>
                        <input id="advogados-nome" value={form.nome} onChange={setF("nome")} placeholder="Nome completo" {...campos.props("nome")} className={campos.cls("nome", inputCls)} />
                        <MensagemCampo campos={campos} nome="nome" />
                      </div>
                      <div className="col-span-2">
                        <label htmlFor="advogados-oab" className={labelCls}>OAB</label>
                        <input id="advogados-oab" value={form.oab ?? ""} onChange={setF("oab")} placeholder="Ex: SP123456" className={inputCls} />
                      </div>
                      <div className="col-span-2">
                        <label htmlFor="advogados-cpf" className={labelCls}>CPF</label>
                        <input id="advogados-cpf" value={form.cpf ?? ""} onChange={setMasked("cpf", maskCpf)} placeholder="000.000.000-00" {...campos.props("cpf")} onBlur={() => campos.avisar("cpf", erroDocumento(form.cpf, "cpf"))} className={campos.cls("cpf", inputCls)} />
                        <MensagemCampo campos={campos} nome="cpf" />
                      </div>
                      <div className="col-span-2">
                        <label htmlFor="advogados-rg" className={labelCls}>RG</label>
                        <input id="advogados-rg" value={form.rg ?? ""} onChange={setF("rg")} placeholder="RG" className={inputCls} />
                      </div>
                      <div className="col-span-1">
                        <label htmlFor="advogados-sigla" className={labelCls}>Sigla</label>
                        <input id="advogados-sigla" value={form.sigla ?? ""} onChange={setF("sigla")} placeholder="JRS" className={inputCls} />
                      </div>
                    </div>

                    <div className="col-span-2">
                      <label htmlFor="advogados-oab-adicionais" className={labelCls}>Outras inscrições na OAB</label>
                      <input id="advogados-oab-adicionais" value={form.oabAdicionais ?? ""} onChange={setF("oabAdicionais")} placeholder="Ex: RJ123456, DF98765" className={inputCls} />
                    </div>

                    {/* Notificações */}
                    <div className="col-span-2 space-y-2">
                      {/* Email + checkbox + rádios (todos na mesma linha) */}
                      <div className="flex items-center gap-4 flex-wrap">
                        <div className="w-72">
                          <label htmlFor="advogados-email-para-notificacoes" className={labelCls}>eMail para notificações</label>
                          <input id="advogados-email-para-notificacoes" type="email" value={form.emailNotif ?? ""} onChange={setF("emailNotif")} placeholder="email@exemplo.com" className={inputCls} />
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <input
                            type="checkbox"
                            id="receberEmailNotif"
                            checked={!!form.receberEmailNotif}
                            onChange={e => setForm(prev => ({ ...prev, receberEmailNotif: e.target.checked }))}
                            className="w-4 h-4 accent-brand-600"
                          />
                          <label htmlFor="receberEmailNotif" className="text-sm font-medium text-gray-700 dark:text-gray-300 cursor-pointer whitespace-nowrap">
                            Receber eMail com as notificações
                          </label>
                        </div>
                        <div className="flex flex-col gap-1 shrink-0">
                          <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400 cursor-pointer">
                            <input type="radio" name="tipoNotif" value="todos"
                              checked={form.tipoNotif === "todos"}
                              onChange={() => setForm(prev => ({ ...prev, tipoNotif: "todos" }))}
                              className="accent-brand-600" />
                            De todos os processos
                          </label>
                          <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400 cursor-pointer">
                            <input type="radio" name="tipoNotif" value="patrono"
                              checked={form.tipoNotif === "patrono"}
                              onChange={() => setForm(prev => ({ ...prev, tipoNotif: "patrono" }))}
                              className="accent-brand-600" />
                            Somente dos que é Patrono
                          </label>
                        </div>
                      </div>
                    </div>

                    {/* Informações adicionais */}
                    <div className="col-span-2 text-xs font-semibold text-gray-400 uppercase tracking-wider pb-1 border-b border-gray-100 dark:border-gray-700 mt-2">
                      Informações Adicionais
                    </div>
                    {/* Layout: 2/3 fixo à esquerda + 1/3 especialidades à direita */}
                    <div className="col-span-2 flex gap-4 items-start">
                      {/* Esquerda: Área, Classificação, Vinculado, Valor-hora (fixos) */}
                      <div className="flex-1 grid grid-cols-2 gap-4">
                        <div>
                          <label htmlFor="advogados-area" className={labelCls}>Área</label>
                          <ComCadastroRapido tipo="areas" nomeItem="área" aoCriar={(i) => { setAreas((l) => comItemNovo(l, i)); setForm((prev) => ({ ...prev, area: i.descricao })); }}>
                            <select id="advogados-area" value={form.area ?? ""} onChange={setF("area")} className={inputCls}>
                              <option value="">— Selecione —</option>
                              {areas.map(a => <option key={a.id} value={a.descricao}>{a.descricao}</option>)}
                            </select>
                          </ComCadastroRapido>
                        </div>
                        <div>
                          <label htmlFor="advogados-classificacao" className={labelCls}>Classificação</label>
                          <ComCadastroRapido tipo="class-advogados" nomeItem="classificação de advogado" aoCriar={(i) => { setClassificacoes((l) => comItemNovo(l, i)); setForm((prev) => ({ ...prev, classificacao: i.descricao })); }}>
                            <select id="advogados-classificacao" value={form.classificacao ?? ""} onChange={setF("classificacao")} className={inputCls}>
                              <option value="">— Selecione —</option>
                              {classificacoes.map(c => <option key={c.id} value={c.descricao}>{c.descricao}</option>)}
                            </select>
                          </ComCadastroRapido>
                        </div>
                        <div>
                          <label htmlFor="advogados-vinculado-ao-usuario" className={labelCls}>Vinculado ao usuário</label>
                          <select id="advogados-vinculado-ao-usuario"
                            value={form.usuariosVinculados ?? ""}
                            onChange={setF("usuariosVinculados")}
                            className={inputCls}
                          >
                            <option value="">— Selecione —</option>
                            {usuarios.map(u => <option key={u.id} value={u.id}>{u.nome}</option>)}
                          </select>
                        </div>
                        <div>
                          <label htmlFor="advogados-valor-hora" className={labelCls}>Valor-hora</label>
                          <div className="relative">
                            <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-gray-400 pointer-events-none">R$</span>
                            <input id="advogados-valor-hora"
                              value={form.valorHora != null ? String(form.valorHora) : ""}
                              onChange={e => {
                                const raw = e.target.value.replace(/\D/g, "");
                                if (!raw) { setForm(prev => ({ ...prev, valorHora: null })); return; }
                                const num = parseInt(raw, 10) / 100;
                                const formatted = num.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
                                setForm(prev => ({ ...prev, valorHora: formatted as unknown as number }));
                              }}
                              placeholder="0,00"
                              className={`${inputCls} pl-8`}
                            />
                          </div>
                        </div>
                      </div>
                      {/* Direita: Especialidades (expansível independentemente) */}
                      <div className="w-64 flex flex-col">
                        <label htmlFor="advogados-especialidades" className={labelCls}>Especialidades</label>
                        <select id="advogados-especialidades"
                          value=""
                          onChange={e => {
                            const v = e.target.value;
                            if (!v || especialidadesSel.includes(v)) return;
                            setEspecialidadesSel(prev => [...prev, v]);
                          }}
                          className={inputCls}
                        >
                          <option value="">— Selecione para adicionar —</option>
                          {especialidadesOpts
                            .filter(e => !especialidadesSel.includes(e.descricao))
                            .map(e => <option key={e.id} value={e.descricao}>{e.descricao}</option>)}
                        </select>
                        <div className="mt-2 min-h-[80px] border border-gray-200 dark:border-gray-600 rounded-lg p-2 flex flex-wrap gap-1.5 content-start overflow-y-auto resize-y">
                          {especialidadesSel.length === 0 ? (
                            <span className="text-xs text-gray-400 italic">Nenhuma especialidade selecionada</span>
                          ) : (
                            especialidadesSel.map(esp => (
                              <span key={esp} className="inline-flex items-center gap-1 pl-2.5 pr-1.5 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300">
                                {esp}
                                <button aria-label="Fechar" type="button" onClick={() => setEspecialidadesSel(prev => prev.filter(e => e !== esp))} className="hover:text-blue-900 dark:hover:text-blue-100">
                                  <X size={11} />
                                </button>
                              </span>
                            ))
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* ── Aba Pessoal ───────────────────────────────────────── */}
                {aba === "pessoal" && (
                  <div className="grid grid-cols-2 gap-4">
                    <div className="col-span-2 text-xs font-semibold text-gray-400 uppercase tracking-wider pb-1 border-b border-gray-100 dark:border-gray-700">
                      Endereço
                    </div>
                    {/* Linha 1: CEP | Endereço | Número */}
                    <div className="col-span-2 flex gap-3">
                      <div className="w-32">
                        <label className={labelCls}>CEP</label>
                        <div className="relative">
                          <input
                            value={form.pessCep ?? ""}
                            onChange={setMasked("pessCep", maskCep)}
                            onBlur={e => buscarCepPess(e.target.value)}
                            placeholder="00000-000"
                            className={inputCls}
                          />
                          {cepLoadingPess && <Loader2 size={13} className="animate-spin absolute right-3 top-1/2 -translate-y-1/2 text-gray-400" />}
                        </div>
                      </div>
                      <div className="flex-1">
                        <label htmlFor="advogados-endereco" className={labelCls}>Endereço</label>
                        <input id="advogados-endereco" value={form.pessEndereco ?? ""} onChange={setF("pessEndereco")} placeholder="Rua, Av., etc." className={inputCls} />
                      </div>
                      <div className="w-20">
                        <label htmlFor="advogados-numero" className={labelCls}>Número</label>
                        <input id="advogados-numero" value={form.pessNumero ?? ""} onChange={setF("pessNumero")} placeholder="Nº" className={inputCls} />
                      </div>
                    </div>
                    {/* Linha 2: Bairro | Cidade | UF */}
                    <div className="col-span-2 flex gap-3">
                      <div className="flex-1">
                        <label htmlFor="advogados-bairro" className={labelCls}>Bairro</label>
                        <input id="advogados-bairro" value={form.pessBairro ?? ""} onChange={setF("pessBairro")} className={inputCls} />
                      </div>
                      <div className="flex-1">
                        <label htmlFor="advogados-cidade" className={labelCls}>Cidade</label>
                        <input id="advogados-cidade" value={form.pessCidade ?? ""} onChange={setF("pessCidade")} className={inputCls} />
                      </div>
                      <div className="w-20">
                        <label htmlFor="advogados-uf" className={labelCls}>UF</label>
                        <input id="advogados-uf" value={form.pessUf ?? ""} onChange={setF("pessUf")} maxLength={2} placeholder="SP" className={inputCls} />
                      </div>
                    </div>
                    {/* Linha 3: Ponto de referência */}
                    <div className="col-span-2">
                      <label htmlFor="advogados-ponto-de-referencia" className={labelCls}>Ponto de referência</label>
                      <input id="advogados-ponto-de-referencia" value={form.pessReferencia ?? ""} onChange={setF("pessReferencia")} placeholder="Próximo a..." className={inputCls} />
                    </div>

                    <div className="col-span-2 text-xs font-semibold text-gray-400 uppercase tracking-wider pb-1 border-b border-gray-100 dark:border-gray-700 mt-2">
                      Contato
                    </div>
                    <div>
                      <label htmlFor="advogados-email" className={labelCls}>eMail</label>
                      <input id="advogados-email" type="email" value={form.pessEmail ?? ""} onChange={setF("pessEmail")} placeholder="email@exemplo.com" className={inputCls} />
                    </div>
                    <div>
                      <label htmlFor="advogados-data-de-nascimento" className={labelCls}>Data de Nascimento</label>
                      <DateInput id="advogados-data-de-nascimento"
                        value={form.pessDataNascimento ?? ""}
                        onChange={e => setForm(prev => ({ ...prev, pessDataNascimento: e.target.value }))}
                      />
                    </div>
                    <div className="col-span-2 flex gap-3">
                      <div className="w-48">
                        <label htmlFor="advogados-telefone" className={labelCls}>Telefone</label>
                        <input id="advogados-telefone" value={form.pessTelefone ?? ""} onChange={setMasked("pessTelefone", maskPhone)} placeholder="(00) 0000-0000" className={inputCls} />
                      </div>
                      <div className="w-48">
                        <label htmlFor="advogados-celular" className={labelCls}>Celular</label>
                        <input id="advogados-celular" value={form.pessCelular ?? ""} onChange={setMasked("pessCelular", maskPhone)} placeholder="(00) 00000-0000" className={inputCls} />
                      </div>
                    </div>
                  </div>
                )}

                {/* ── Aba Comercial ─────────────────────────────────────── */}
                {aba === "comercial" && (
                  <div className="grid grid-cols-2 gap-4">
                    <div className="col-span-2 flex gap-3">
                      <div className="flex-1">
                        <label htmlFor="advogados-escritorio" className={labelCls}>Escritório</label>
                        <input id="advogados-escritorio" value={form.commEscritorio ?? ""} onChange={setF("commEscritorio")} className={inputCls} />
                      </div>
                      <div className="w-48">
                        <label htmlFor="advogados-cnpj" className={labelCls}>CNPJ</label>
                        <input id="advogados-cnpj" value={form.commCnpj ?? ""} onChange={setMasked("commCnpj", maskCnpj)} placeholder="00.000.000/0000-00" {...campos.props("commCnpj")} onBlur={() => campos.avisar("commCnpj", erroDocumento(form.commCnpj, "cnpj"))} className={campos.cls("commCnpj", inputCls)} />
                        <MensagemCampo campos={campos} nome="commCnpj" />
                      </div>
                    </div>

                    <div className="col-span-2 text-xs font-semibold text-gray-400 uppercase tracking-wider pb-1 border-b border-gray-100 dark:border-gray-700 mt-2">
                      Endereço
                    </div>
                    {/* Linha 1: CEP | Endereço | Número */}
                    <div className="col-span-2 flex gap-3">
                      <div className="w-32">
                        <label className={labelCls}>CEP</label>
                        <div className="relative">
                          <input
                            value={form.commCep ?? ""}
                            onChange={setMasked("commCep", maskCep)}
                            onBlur={e => buscarCepComm(e.target.value)}
                            placeholder="00000-000"
                            className={inputCls}
                          />
                          {cepLoadingComm && <Loader2 size={13} className="animate-spin absolute right-3 top-1/2 -translate-y-1/2 text-gray-400" />}
                        </div>
                      </div>
                      <div className="flex-1">
                        <label htmlFor="advogados-endereco-2" className={labelCls}>Endereço</label>
                        <input id="advogados-endereco-2" value={form.commEndereco ?? ""} onChange={setF("commEndereco")} placeholder="Rua, Av., etc." className={inputCls} />
                      </div>
                      <div className="w-20">
                        <label htmlFor="advogados-numero-2" className={labelCls}>Número</label>
                        <input id="advogados-numero-2" value={form.commNumero ?? ""} onChange={setF("commNumero")} placeholder="Nº" className={inputCls} />
                      </div>
                    </div>
                    {/* Linha 2: Bairro | Cidade | UF */}
                    <div className="col-span-2 flex gap-3">
                      <div className="flex-1">
                        <label htmlFor="advogados-bairro-2" className={labelCls}>Bairro</label>
                        <input id="advogados-bairro-2" value={form.commBairro ?? ""} onChange={setF("commBairro")} className={inputCls} />
                      </div>
                      <div className="flex-1">
                        <label htmlFor="advogados-cidade-2" className={labelCls}>Cidade</label>
                        <input id="advogados-cidade-2" value={form.commCidade ?? ""} onChange={setF("commCidade")} className={inputCls} />
                      </div>
                      <div className="w-20">
                        <label htmlFor="advogados-uf-2" className={labelCls}>UF</label>
                        <input id="advogados-uf-2" value={form.commUf ?? ""} onChange={setF("commUf")} maxLength={2} placeholder="SP" className={inputCls} />
                      </div>
                    </div>

                    <div className="col-span-2 text-xs font-semibold text-gray-400 uppercase tracking-wider pb-1 border-b border-gray-100 dark:border-gray-700 mt-2">
                      Contato
                    </div>
                    <div className="col-span-2 flex gap-3">
                      <div className="flex-1">
                        <label htmlFor="advogados-email-2" className={labelCls}>eMail</label>
                        <input id="advogados-email-2" type="email" value={form.commEmail ?? ""} onChange={setF("commEmail")} placeholder="email@empresa.com" className={inputCls} />
                      </div>
                      <div className="w-48">
                        <label htmlFor="advogados-telefone-2" className={labelCls}>Telefone</label>
                        <input id="advogados-telefone-2" value={form.commTelefone ?? ""} onChange={setMasked("commTelefone", maskPhone)} placeholder="(00) 0000-0000" className={inputCls} />
                      </div>
                      <div className="w-48">
                        <label htmlFor="advogados-celular-2" className={labelCls}>Celular</label>
                        <input id="advogados-celular-2" value={form.commCelular ?? ""} onChange={setMasked("commCelular", maskPhone)} placeholder="(00) 00000-0000" className={inputCls} />
                      </div>
                    </div>
                  </div>
                )}

                {formError && <p className="mt-4 text-xs text-red-500">{formError}</p>}
              </div>

              <div className={modalFooterCls}>
                <button type="button" onClick={closeModal} className={btnSecondaryCls}>Cancelar</button>
                {(editing ? pode.canEdit : pode.canCreate) && <button type="submit" disabled={saving} className={btnPrimaryCls}>
                  {saving && <Loader2 size={15} className="animate-spin" />}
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
