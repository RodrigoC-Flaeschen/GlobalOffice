/*
 * EmpresasPage — CRUD de empresas (multi-empresa, com empresa principal)
 * Rota: /cadastros/empresas
 * Lista: Nome | CNPJ | Fantasia | Telefone | Principal | Id | Ações
 * Modal com 4 abas/seções: Identificação, Endereço, Regime Tributário, Contador
 */

import React, { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { Plus, Pencil, Trash2, Loader2, Star, X, Building2, Search, Scale, Users } from "lucide-react";
import { QuadroSocietarioModal } from "./QuadroSocietarioModal";
import { inputCls, labelCls, maskCnpj, maskPhone, maskCep, thIdCls, tdIdCls, thAcoesCls, tdAcoesCls, iconBtnCls } from '../../../styles/form';
import { IdBadge } from '../../../components/common/IdBadge';
import { api } from '../../../services/api';
import { useToast } from '../../../hooks/useToast';
import { usePagination } from '../../../hooks/usePagination';
import { Toast } from '../../../components/common/Toast';
import { ConfirmDialog } from '../../../components/common/ConfirmDialog';
import { Pagination } from '../../../components/common/Pagination';
import { Janela } from "../../../components/ui/Janela";
import { EsqueletoTabela } from "../../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../../components/ui/ErroCarregamento";
import { ListaVazia } from "../../../components/ui/ListaVazia";
import { useErrosCampos, type ErrosCampos } from "../../../hooks/useErrosCampos";
import { MensagemCampo } from "../../../components/ui/MensagemCampo";
import { documentoRepetidoNaLista, erroDocumento } from "../../../utils/documento";
import { emailValido } from "../../../utils/formatar";
import { useEstadoNaUrl } from "../../../hooks/useEstadoNaUrl";

import { useOrdenacao } from "../../../hooks/useOrdenacao";
import { ThOrdenavel } from "../../../components/ui/ThOrdenavel";
import { usePermission } from "../../../hooks/usePermission";
interface Empresa {
  id: number | string;
  razaoSocial: string;
  fantasia?: string;
  cnpj?: string;
  telefone?: string;
  principal?: boolean;
  logomarca?: string;
  inscricaoEstadual?: string;
  inscricaoMunicipal?: string;
  cnae?: string;
  cep?: string;
  endereco?: string;
  numero?: string;
  complemento?: string;
  bairro?: string;
  cidade?: string;
  uf?: string;
  codMunicipio?: string;
  emailFinanceiro?: string;
  regimeTributacao?: string;
  optanteSn?: string;
  emailContador?: string;
  cnpjContador?: string;
  codigoContabil?: string;
  enviaNfeIndividuais?: boolean;
  textoPadraoIss?: string;
  codTribMunicipio?: string;
  sociedadeUniprofissional?: boolean;
  emailAlternativo?: string;
  fluxoCadastroClientes?: string;
  prazoPadrao?: number;
  textoBoasVindas?: string;
}

const emptyForm: Omit<Empresa, "id"> = {
  razaoSocial: "",
  fantasia: "",
  cnpj: "",
  principal: false,
  logomarca: "",
  inscricaoEstadual: "",
  inscricaoMunicipal: "",
  cnae: "",
  cep: "",
  endereco: "",
  numero: "",
  complemento: "",
  bairro: "",
  cidade: "",
  uf: "",
  codMunicipio: "",
  emailFinanceiro: "",
  telefone: "",
  regimeTributacao: "lucro_presumido",
  optanteSn: "nao_optante",
  emailContador: "",
  cnpjContador: "",
  codigoContabil: "",
  enviaNfeIndividuais: false,
  textoPadraoIss: "",
  codTribMunicipio: "",
  sociedadeUniprofissional: false,
  emailAlternativo: "",
  fluxoCadastroClientes: "",
  prazoPadrao: 0,
  textoBoasVindas: "",
};

type Section = "identificacao" | "regime" | "contador";

const SECTIONS: { key: Section; label: string }[] = [
  { key: "identificacao", label: "Identificação" },
  { key: "regime", label: "Regime Tributário" },
  { key: "contador", label: "Contador" },
];

const FormField: React.FC<{
  label: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  type?: string;
  placeholder?: string;
  required?: boolean;
  /** Liga o campo aos erros de preenchimento (borda em destaque e mensagem abaixo). */
  campo?: { nome: string; erros: ErrosCampos };
}> = ({ label, value, onChange, type = "text", placeholder = "", required = false, campo }) => (
  <div>
    <label htmlFor="empresas-campo" className={labelCls}>{label}{required && " *"}</label>
    <input id="empresas-campo"
      type={type}
      required={required}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      {...(campo ? campo.erros.props(campo.nome) : {})}
      className={campo ? campo.erros.cls(campo.nome, inputCls) : inputCls}
    />
    {campo && <MensagemCampo campos={campo.erros} nome={campo.nome} />}
  </div>
);

const EmpresasPage: React.FC = () => {
  const pode = usePermission("empresas");
  const [quadroDe, setQuadroDe] = useState<Empresa | null>(null);
  const [items, setItems] = useState<Empresa[]>([]);
  const [loading, setLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Empresa | null>(null);
  const [form, setForm] = useState<Omit<Empresa, "id">>(emptyForm);
  const [section, setSection] = useState<Section>("identificacao");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  // Erros de preenchimento aparecem junto do campo (borda em destaque e cursor no campo).
  const campos = useErrosCampos();
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [cepLoading, setCepLoading] = useState(false);
  const logoRef = useRef<HTMLInputElement>(null);
  const { toast, showToast } = useToast();
  const [confirmDialog, setConfirmDialog] = useState<{ open: boolean; label: string; onConfirm: () => void | Promise<unknown> }>({
    open: false, label: "", onConfirm: () => {},
  });

  const itensFiltrados = useMemo(() => {
    if (!busca.trim()) return items;
    const q = busca.toLowerCase();
    const qDigits = busca.replace(/\D/g, '');
    return items.filter(item => {
      const textoMatch = [item.razaoSocial, item.fantasia].some(v => String(v ?? '').toLowerCase().includes(q));
      const digitosMatch = qDigits.length > 0 && [item.cnpj, item.telefone]
        .some(v => String(v ?? '').replace(/\D/g, '').includes(qDigits));
      return textoMatch || digitosMatch;
    });
  }, [items, busca]);

  const ordem = useOrdenacao(itensFiltrados);
  const { page, setPage, totalPages, paginatedItems, total, pageSize } = usePagination(ordem.itens, undefined, { naUrl: true });

  const load = useCallback(async () => {
    setLoading(true);
    setErroCarga(false);
    try {
      const res = await api.get('/v1/empresas');
      setItems(Array.isArray(res.data) ? res.data : res.data.data || []);
    } catch {
      setItems([]);
      setErroCarga(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const set = (field: keyof typeof emptyForm) => (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const val = e.target.type === "checkbox" ? (e.target as HTMLInputElement).checked : e.target.value;
    setForm((prev) => ({ ...prev, [field]: val }));
  };

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result as string;
      setLogoPreview(dataUrl);
      setForm((prev) => ({ ...prev, logomarca: dataUrl }));
    };
    reader.readAsDataURL(file);
  };

  const buscarCep = async (cep: string) => {
    const digits = cep.replace(/\D/g, "");
    if (digits.length !== 8) return;
    setCepLoading(true);
    try {
      const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`);
      if (res.ok) {
        const data = await res.json();
        if (!data.erro) {
          setForm((prev) => ({
            ...prev,
            endereco: data.logradouro || prev.endereco,
            bairro: data.bairro || prev.bairro,
            cidade: data.localidade || prev.cidade,
            uf: data.uf || prev.uf,
            codMunicipio: data.ibge || prev.codMunicipio,
          }));
        }
      }
    } catch { /* ignora silenciosamente */ } finally {
      setCepLoading(false);
    }
  };

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setLogoPreview(null);
    setSection("identificacao");
    setFormError(""); campos.limparTodos();
    setModalOpen(true);
  };

  const openEdit = (item: Empresa) => {
    setEditing(item);
    const formKeys = Object.keys(emptyForm) as Array<keyof typeof emptyForm>;
    const picked = formKeys.reduce((acc, key) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (acc as any)[key] = (item as any)[key] ?? emptyForm[key];
      return acc;
    }, { ...emptyForm });
    setForm(picked);
    setLogoPreview(item.logomarca || null);
    setSection("identificacao");
    setFormError(""); campos.limparTodos();
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditing(null);
    setLogoPreview(null);
    setFormError(""); campos.limparTodos();
  };

  /** CNPJ com dígito certo e que não seja de outra empresa já cadastrada. */
  const conferirCnpj = () =>
    erroDocumento(form.cnpj, "cnpj") ??
    documentoRepetidoNaLista(items, form.cnpj, (e) => e.cnpj, (e) => `a empresa ${e.razaoSocial}`, editing?.id);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.razaoSocial?.trim()) {
      campos.marcar("razaoSocial", "Razão Social é obrigatória.");
      setSection("identificacao");
      return;
    }
    const erroCnpj = conferirCnpj();
    if (erroCnpj) {
      campos.marcar("cnpj", erroCnpj);
      setSection("identificacao");
      return;
    }
    const erroCnpjContador = erroDocumento(form.cnpjContador, "cnpj");
    if (erroCnpjContador) {
      campos.marcar("cnpjContador", erroCnpjContador);
      setSection("contador");
      return;
    }
    if (!emailValido(form.emailFinanceiro)) {
      campos.marcar("emailFinanceiro", "E-mail inválido. Ex.: financeiro@empresa.com");
      setSection("regime");
      return;
    }
    if (!emailValido(form.emailContador)) {
      campos.marcar("emailContador", "E-mail inválido. Ex.: contador@escritorio.com");
      setSection("contador");
      return;
    }
    setSaving(true);
    setFormError(""); campos.limparTodos();
    try {
      if (editing) {
        await api.put(`/v1/empresas/${editing.id}`, form);
      } else {
        await api.post('/v1/empresas', form);
      }
      closeModal();
      load();
      showToast('success', editing ? 'Empresa alterada com sucesso!' : 'Empresa cadastrada com sucesso!');
    } catch (err: any) {
      const msg = err?.response?.data?.message || "Erro ao salvar. Tente novamente.";
      // CNPJ que já é de outra empresa: o aviso aparece no próprio campo.
      if (err?.response?.status === 409) {
        setSection("identificacao");
        campos.marcar("cnpj", msg);
        return;
      }
      setFormError(msg);
      showToast('error', msg);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (item: Empresa) => {
    setConfirmDialog({
      open: true,
      label: item.razaoSocial,
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.delete(`/v1/empresas/${item.id}`);
            load();
            showToast('success', `"${item.razaoSocial}" excluída com sucesso!`);
          } catch {
            showToast('error', 'Erro ao excluir. Tente novamente.');
          }
        } finally {
          setConfirmDialog((prev) => ({ ...prev, open: false }));
        }
      },
    });
  };

  const markPrincipal = async (item: Empresa) => {
    try {
      await api.patch(`/v1/empresas/${item.id}/principal`);
      load();
      showToast('success', `"${item.razaoSocial}" definida como empresa principal!`);
    } catch {
      showToast('error', 'Erro ao marcar como principal. Tente novamente.');
    }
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
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">Empresas</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{items.length} empresa(s) cadastrada(s)</p>
        </div>
        {pode.canCreate && <button onClick={openCreate} className="flex items-center gap-2 px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white rounded-xl transition text-sm font-medium">
          <Plus size={16} />
          Nova
        </button>}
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

      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
        {loading ? (
          <EsqueletoTabela colunas={3} />
        ) : erroCarga ? (
          <ErroCarregamento aoTentarDeNovo={() => load()} />
        ) : items.length === 0 ? (
          <ListaVazia icone={<Building2 size={36} strokeWidth={1.5} />} titulo="Nenhuma empresa cadastrada" acao={pode.canCreate ? { rotulo: "Cadastrar empresa", aoClicar: openCreate } : undefined} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  {([["Nome da Empresa", "razaoSocial"], ["CNPJ", "cnpj"], ["Nome de Fantasia", "fantasia"], ["Telefone", "telefone"], ["Principal", "principal"], ["Id", null], ["Ações", null]] as [string, string | null][]).map(([h, campo]) => (
                    <ThOrdenavel key={h} ordem={ordem} campo={campo} className={h === "Id" ? thIdCls : h === "Ações" ? thAcoesCls : "px-3 py-4 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider text-left"}>{h}</ThOrdenavel>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {paginatedItems.map((item) => (
                  <tr key={item.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/50 transition">
                    <td className="px-3 py-3 text-sm font-medium text-gray-800 dark:text-white">{item.razaoSocial}</td>
                    <td className="px-3 py-3 text-sm text-gray-500 dark:text-gray-400">{item.cnpj || "—"}</td>
                    <td className="px-3 py-3 text-sm text-gray-500 dark:text-gray-400">{item.fantasia || "—"}</td>
                    <td className="px-3 py-3 text-sm text-gray-500 dark:text-gray-400">{item.telefone || "—"}</td>
                    <td className="px-3 py-3">
                      {item.principal
                        ? <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-700 dark:bg-yellow-900/20 dark:text-yellow-400">Principal</span>
                        : <span className="text-xs text-gray-400">—</span>
                      }
                    </td>
                    <td className={tdIdCls}><IdBadge id={item.id} /></td>
                    <td className={tdAcoesCls}>
                      <div className="flex items-center justify-center gap-1">
                        <button onClick={() => openEdit(item)} className={iconBtnCls} title="Editar"><Pencil size={15} /></button>
                        {pode.canDelete && <button onClick={() => handleDelete(item)} className={iconBtnCls} title="Excluir"><Trash2 size={15} /></button>}
                        {!item.principal && (
                          <button
                            onClick={() => markPrincipal(item)}
                            className={iconBtnCls}
                            title="Marcar como empresa principal"
                          >
                            <Star size={15} />
                          </button>
                        )}
                        <button onClick={() => setQuadroDe(item)} className={iconBtnCls} title="Quadro societário e e-mail do DJEN" aria-label="Quadro societário e e-mail do DJEN">
                          <Users size={15} />
                        </button>
                        <button
                          disabled
                          className="p-1.5 text-gray-300 dark:text-gray-600 rounded-lg cursor-not-allowed"
                          title="Capturar e cadastrar processos (em breve)"
                        >
                          <Scale size={15} />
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

      {/* Modal */}
      {modalOpen && (
        <Janela aoFechar={closeModal} className="fixed inset-0 bg-black/50 z-janela flex items-start justify-center pt-14 px-4 pb-4 overflow-y-auto">
          <div className="bg-white dark:bg-gray-800 rounded-2xl w-full max-w-2xl shadow-xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-gray-700">
              <h2 className="text-lg font-semibold text-gray-800 dark:text-white">
                {editing ? "Editar Empresa" : "Nova Empresa"}
              </h2>
              <button aria-label="Fechar" onClick={closeModal} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"><X size={20} /></button>
            </div>

            {/* Section tabs */}
            <div className="flex border-b border-gray-100 dark:border-gray-700 px-6 pt-3 gap-1 overflow-x-auto">
              {SECTIONS.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => setSection(s.key)}
                  className={`px-4 py-2 text-sm font-medium rounded-t-lg transition whitespace-nowrap ${
                    section === s.key
                      ? "bg-brand-600 text-white"
                      : "text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleSave} noValidate className="p-6 space-y-4">
              {formError && (
                <div className="bg-red-50 dark:bg-red-900/20 text-red-600 text-sm rounded-xl p-3">{formError}</div>
              )}

              {section === "identificacao" && (
                <div className="space-y-4">
                  {/* Linha 1: CNPJ + Empresa principal + Logo (mesma linha) */}
                  <div className="flex items-end gap-4">
                    <div className="w-48 flex-shrink-0">
                      <label htmlFor="empresas-cnpj" className={labelCls}>CNPJ</label>
                      <input id="empresas-cnpj"
                        type="text"
                        value={form.cnpj || ""}
                        onChange={(e) => setForm((prev) => ({ ...prev, cnpj: maskCnpj(e.target.value) }))}
                        placeholder="00.000.000/0000-00"
                        {...campos.props("cnpj")}
                        onBlur={() => campos.avisar("cnpj", conferirCnpj())}
                        className={campos.cls("cnpj", inputCls)}
                      />
                      <MensagemCampo campos={campos} nome="cnpj" />
                    </div>
                    <div className="flex-1" />
                    <div className="flex items-center gap-2 pb-1">
                      <input type="checkbox" id="principal" checked={!!form.principal} onChange={set("principal")} className="w-4 h-4 text-brand-600 rounded" />
                      <label htmlFor="principal" className="text-sm text-gray-700 dark:text-gray-300 cursor-pointer whitespace-nowrap">Empresa principal</label>
                    </div>
                    <div className="flex flex-col items-center gap-0.5 flex-shrink-0">
                      <div className="relative">
                        <div className="w-14 h-14 rounded-xl border-2 border-dashed border-gray-300 dark:border-gray-600 flex items-center justify-center bg-gray-50 dark:bg-gray-700 hover:border-brand-400 transition overflow-hidden cursor-pointer" onClick={() => logoRef.current?.click()} title="Clique para escolher a logomarca">
                          {logoPreview
                            ? <img src={logoPreview} alt="Logo" className="w-full h-full object-contain" />
                            : <Star size={20} className="text-gray-400" />
                          }
                        </div>
                        {logoPreview && (
                          <button
                            type="button"
                            onClick={() => { setLogoPreview(null); setForm((prev) => ({ ...prev, logomarca: "" })); if (logoRef.current) logoRef.current.value = ""; }}
                            className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-red-500 hover:bg-red-600 text-white flex items-center justify-center shadow transition"
                            title="Remover logo"
                          >
                            <X size={9} />
                          </button>
                        )}
                      </div>
                      <span className="text-2xs text-gray-400 cursor-pointer" onClick={() => logoRef.current?.click()}>{logoPreview ? "Alterar logo" : "Logomarca"}</span>
                      <input ref={logoRef} type="file" accept="image/*" className="hidden" onChange={handleLogoChange} />
                    </div>
                  </div>

                  {/* Linha 2: Razão Social (maior) + Nome Fantasia (menor) */}
                  <div className="grid grid-cols-3 gap-4">
                    <div className="col-span-2">
                      <FormField label="Razão Social" value={form.razaoSocial || ""} onChange={set("razaoSocial")} placeholder="Razão Social da empresa" required campo={{ nome: "razaoSocial", erros: campos }} />
                    </div>
                    <div>
                      <FormField label="Nome de Fantasia" value={form.fantasia || ""} onChange={set("fantasia")} placeholder="Nome fantasia" />
                    </div>
                  </div>

                  {/* Linha 3: Insc. Estadual + Insc. Municipal + CNAE (compacto com ?) */}
                  <div className="flex gap-4">
                    <div className="flex-1">
                      <FormField label="Inscrição Estadual" value={form.inscricaoEstadual || ""} onChange={set("inscricaoEstadual")} />
                    </div>
                    <div className="flex-1">
                      <FormField label="Inscrição Municipal" value={form.inscricaoMunicipal || ""} onChange={set("inscricaoMunicipal")} />
                    </div>
                    <div className="w-36 flex-shrink-0">
                      <label htmlFor="empresas-cnae" className={`${labelCls} flex items-center gap-1`}>
                        CNAE
                        <a href="https://cnae.ibge.gov.br/" target="_blank" rel="noopener noreferrer" title="Consulta CNAE" className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-full bg-brand-500 text-white text-3xs font-bold hover:bg-brand-600 transition flex-shrink-0">?</a>
                      </label>
                      <input id="empresas-cnae"
                        type="text"
                        value={form.cnae || ""}
                        onChange={set("cnae")}
                        placeholder="0000-0/00"
                        className={inputCls}
                      />
                    </div>
                  </div>

                  {/* Linha 4: CEP + Endereço + Número */}
                  <div className="flex gap-4">
                    <div className="w-32 flex-shrink-0">
                      <div>
                        <label htmlFor="empresas-cep" className={labelCls}>
                          CEP {cepLoading && <span className="text-brand-500 normal-case text-3xs">buscando...</span>}
                        </label>
                        <input id="empresas-cep"
                          type="text"
                          value={form.cep || ""}
                          onChange={(e) => setForm((prev) => ({ ...prev, cep: maskCep(e.target.value) }))}
                          onBlur={(e) => buscarCep(e.target.value)}
                          placeholder="00000-000"
                          className={inputCls}
                        />
                      </div>
                    </div>
                    <div className="flex-1">
                      <FormField label="Endereço" value={form.endereco || ""} onChange={set("endereco")} placeholder="Rua, Av., etc." />
                    </div>
                    <div className="w-24 flex-shrink-0">
                      <FormField label="Número" value={form.numero || ""} onChange={set("numero")} />
                    </div>
                  </div>

                  {/* Linha 5: Complemento + Bairro */}
                  <div className="grid grid-cols-2 gap-4">
                    <FormField label="Complemento" value={form.complemento || ""} onChange={set("complemento")} />
                    <FormField label="Bairro" value={form.bairro || ""} onChange={set("bairro")} />
                  </div>

                  {/* Linha 6: Cidade + UF + Cód. Município */}
                  <div className="flex gap-4">
                    <div className="flex-1">
                      <FormField label="Cidade" value={form.cidade || ""} onChange={set("cidade")} />
                    </div>
                    <div className="w-16 flex-shrink-0">
                      <FormField label="UF" value={form.uf || ""} onChange={set("uf")} placeholder="DF" />
                    </div>
                    <div className="w-36 flex-shrink-0">
                      <FormField label="Cód. Município" value={form.codMunicipio || ""} onChange={set("codMunicipio")} />
                    </div>
                  </div>

                  {/* Linha 7: Email Financeiro + Telefone */}
                  <div className="flex gap-4">
                    <div className="flex-1">
                      <FormField label="eMail Financeiro" value={form.emailFinanceiro || ""} onChange={set("emailFinanceiro")} type="email" placeholder="financeiro@empresa.com" campo={{ nome: "emailFinanceiro", erros: campos }} />
                    </div>
                    <div className="w-36 flex-shrink-0">
                      <label htmlFor="empresas-telefone" className={labelCls}>Telefone</label>
                      <input id="empresas-telefone"
                        type="text"
                        value={form.telefone || ""}
                        onChange={(e) => setForm((prev) => ({ ...prev, telefone: maskPhone(e.target.value) }))}
                        placeholder="(61) 99999-9999"
                        className={inputCls}
                      />
                    </div>
                  </div>
                </div>
              )}

              {section === "regime" && (
                <div className="space-y-4">
                  <div>
                    <label className={labelCls}>Regime de Tributação</label>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { value: "lucro_presumido", label: "Lucro presumido" },
                        { value: "lucro_real", label: "Lucro real" },
                        { value: "simples", label: "SIMPLES Nacional" },
                        { value: "simples_excesso", label: "SIMPLES com excesso de receita" },
                      ].map((opt) => (
                        <label key={opt.value} className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="radio"
                            name="regimeTributacao"
                            value={opt.value}
                            checked={form.regimeTributacao === opt.value}
                            onChange={() => setForm((p) => ({ ...p, regimeTributacao: opt.value }))}
                            className="w-4 h-4 text-brand-600"
                          />
                          <span className="text-sm text-gray-700 dark:text-gray-300">{opt.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                  {/* Optante SN + Cód. Trib. Município na mesma linha */}
                  <div className="flex gap-4">
                    <div className="w-40 flex-shrink-0">
                      <label htmlFor="empresas-optante-sn" className={labelCls}>Optante SN</label>
                      <select id="empresas-optante-sn" value={form.optanteSn || ""} onChange={set("optanteSn")} className={inputCls}>
                        <option value="nao_optante">Não Optante</option>
                        <option value="optante_mei">Optante MEI</option>
                        <option value="optante_meepp">Optante MEEPP</option>
                      </select>
                    </div>
                    <div className="w-[30%] flex-shrink-0">
                      <FormField label="Cód. Trib. Município" value={form.codTribMunicipio || ""} onChange={set("codTribMunicipio")} placeholder="Código de tributação municipal" />
                    </div>
                  </div>

                </div>
              )}

              {section === "contador" && (
                <div className="space-y-4">
                  {/* Linha 1: Email (flex-1) + CNPJ (fixo proporcional) */}
                  <div className="flex gap-4">
                    <div className="flex-1">
                      <FormField label="eMail do contador" value={form.emailContador || ""} onChange={set("emailContador")} type="email" placeholder="contador@escritorio.com" campo={{ nome: "emailContador", erros: campos }} />
                    </div>
                    <div className="w-44 flex-shrink-0">
                      <label htmlFor="empresas-cnpj-do-contador" className={labelCls}>CNPJ do contador</label>
                      <input id="empresas-cnpj-do-contador"
                        type="text"
                        value={form.cnpjContador || ""}
                        onChange={(e) => setForm((prev) => ({ ...prev, cnpjContador: maskCnpj(e.target.value) }))}
                        placeholder="00.000.000/0000-00"
                        {...campos.props("cnpjContador")}
                        onBlur={() => campos.avisar("cnpjContador", erroDocumento(form.cnpjContador, "cnpj"))}
                        className={campos.cls("cnpjContador", inputCls)}
                      />
                      <MensagemCampo campos={campos} nome="cnpjContador" />
                    </div>
                  </div>
                  {/* Linha 2: Código contábil + Envia NFe */}
                  <div className="flex gap-4 items-end">
                    <div className="w-44 flex-shrink-0">
                      <FormField label="Código contábil" value={form.codigoContabil || ""} onChange={set("codigoContabil")} />
                    </div>
                    <div className="flex items-center gap-2 pb-1.5">
                      <input type="checkbox" id="nfeInd" checked={!!form.enviaNfeIndividuais} onChange={set("enviaNfeIndividuais")} className="w-4 h-4 text-brand-600 rounded" />
                      <label htmlFor="nfeInd" className="text-sm text-gray-700 dark:text-gray-300 cursor-pointer">Envia NFe individuais</label>
                    </div>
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
          </div>
        </Janela>
      )}
      {quadroDe && (
        <QuadroSocietarioModal
          empresa={{ id: Number(quadroDe.id), razaoSocial: quadroDe.razaoSocial }}
          podeEditar={pode.canEdit}
          aoFechar={() => setQuadroDe(null)}
        />
      )}
    </div>
  );
};

export default EmpresasPage;
