/*
 * EscritoriosPage — CRUD de escritórios vinculados a uma empresa
 * Rota: /cadastros/escritorios
 * Lista os escritórios da empresa selecionada (padrão: empresa principal)
 */

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { Plus, Pencil, Trash2, Loader2, Building, X, Search, ChevronDown } from "lucide-react";
import { inputCls, labelCls, maskCnpj, maskCep, maskPhone, thIdCls, tdIdCls, thAcoesCls, tdAcoesCls, iconBtnCls } from '../../../styles/form';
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
import { useErrosCampos } from "../../../hooks/useErrosCampos";
import { MensagemCampo } from "../../../components/ui/MensagemCampo";
import { documentoRepetidoNaLista, erroDocumento } from "../../../utils/documento";
import { emailValido } from "../../../utils/formatar";
import { useEstadoNaUrl } from "../../../hooks/useEstadoNaUrl";

import { useOrdenacao } from "../../../hooks/useOrdenacao";
import { ThOrdenavel } from "../../../components/ui/ThOrdenavel";
import { usePermission } from "../../../hooks/usePermission";
interface Empresa {
  id: number;
  razaoSocial: string;
  fantasia?: string;
  principal?: boolean;
}

interface Escritorio {
  id: number | string;
  escritorio: string;
  empresaId?: number | null;
  cnpj?: string;
  telefone?: string;
  email?: string;
  cep?: string;
  endereco?: string;
  numero?: string;
  complemento?: string;
  bairro?: string;
  cidade?: string;
  uf?: string;
  codMunicipio?: string;
  inscricaoEstadual?: string;
  inscricaoMunicipal?: string;
  cnae?: string;
}

const emptyForm: Omit<Escritorio, "id"> = {
  escritorio: "",
  empresaId: null,
  cnpj: "",
  cep: "",
  endereco: "",
  numero: "",
  complemento: "",
  bairro: "",
  cidade: "",
  uf: "",
  codMunicipio: "",
  telefone: "",
  email: "",
  inscricaoEstadual: "",
  inscricaoMunicipal: "",
  cnae: "",
};

const EscritoriosPage: React.FC = () => {
  const pode = usePermission("escritorios");
  const [items, setItems] = useState<Escritorio[]>([]);
  const [loading, setLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Escritorio | null>(null);
  const [form, setForm] = useState<Omit<Escritorio, "id">>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  // Erros de preenchimento aparecem junto do campo (borda em destaque e cursor no campo).
  const campos = useErrosCampos();
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");
  const [cepLoading, setCepLoading] = useState(false);
  const [empresas, setEmpresas] = useState<Empresa[]>([]);
  const [empresaSelecionada, setEmpresaSelecionada] = useState<Empresa | null>(null);
  const { toast, showToast } = useToast();
  const [confirmDialog, setConfirmDialog] = useState<{ open: boolean; label: string; onConfirm: () => void | Promise<unknown> }>({
    open: false, label: "", onConfirm: () => {},
  });

  useEffect(() => {
    const loadEmpresas = async () => {
      try {
        const res = await api.get('/v1/empresas');
        const lista: Empresa[] = Array.isArray(res.data) ? res.data : res.data.data || [];
        setEmpresas(lista);
        const principal = lista.find(e => e.principal) || lista[0] || null;
        setEmpresaSelecionada(principal);
      } catch {
        setEmpresas([]);
      }
    };
    loadEmpresas();
  }, []);

  const itensFiltrados = useMemo(() => {
    if (!busca.trim()) return items;
    const q = busca.toLowerCase();
    const qDigits = busca.replace(/\D/g, '');
    return items.filter(item => {
      const textoMatch = [item.escritorio].some(v => String(v ?? '').toLowerCase().includes(q));
      const digitosMatch = qDigits.length > 0 && [item.cnpj, item.telefone]
        .some(v => String(v ?? '').replace(/\D/g, '').includes(qDigits));
      return textoMatch || digitosMatch;
    });
  }, [items, busca]);

  const ordem = useOrdenacao(itensFiltrados);
  const { page, setPage, totalPages, paginatedItems, total, pageSize } = usePagination(ordem.itens, undefined, { naUrl: true });

  const load = useCallback(async (empresaId?: number) => {
    setLoading(true);
    setErroCarga(false);
    try {
      const url = empresaId ? `/v1/escritorios?empresaId=${empresaId}` : '/v1/escritorios';
      const res = await api.get(url);
      setItems(Array.isArray(res.data) ? res.data : res.data.data || []);
    } catch {
      setItems([]);
      setErroCarga(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (empresaSelecionada) load(empresaSelecionada.id);
  }, [load, empresaSelecionada]);

  const setField = (field: keyof typeof emptyForm) => (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const buscarCep = async (cep: string) => {
    const digits = cep.replace(/\D/g, '');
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
    } catch { /* silently ignore */ }
    finally { setCepLoading(false); }
  };

  const openCreate = () => {
    setEditing(null);
    setForm({ ...emptyForm, empresaId: empresaSelecionada?.id ?? null });
    setFormError(""); campos.limparTodos();
    setModalOpen(true);
  };

  const openEdit = (item: Escritorio) => {
    setEditing(item);
    setForm({ ...emptyForm, ...item });
    setFormError(""); campos.limparTodos();
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditing(null);
    setFormError(""); campos.limparTodos();
  };

  /** CNPJ com dígito certo e que não seja de outro escritório já cadastrado. */
  const conferirCnpj = () =>
    erroDocumento(form.cnpj, "cnpj") ??
    documentoRepetidoNaLista(items, form.cnpj, (e) => e.cnpj, (e) => `o escritório ${e.escritorio}`, editing?.id);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.escritorio.trim()) {
      campos.marcar("escritorio", "Nome do escritório é obrigatório.");
      return;
    }
    const erroCnpj = conferirCnpj();
    if (erroCnpj) {
      campos.marcar("cnpj", erroCnpj);
      return;
    }
    if (!emailValido(form.email)) {
      campos.marcar("email", "E-mail inválido. Ex.: email@escritorio.com");
      return;
    }
    setSaving(true);
    setFormError(""); campos.limparTodos();
    try {
      const payload = { ...form, empresaId: empresaSelecionada?.id ?? null };
      if (editing) {
        await api.put(`/v1/escritorios/${editing.id}`, payload);
      } else {
        await api.post('/v1/escritorios', payload);
      }
      closeModal();
      if (empresaSelecionada) load(empresaSelecionada.id);
      showToast('success', editing ? 'Escritório alterado com sucesso!' : 'Escritório cadastrado com sucesso!');
    } catch (err: any) {
      const msg = err?.response?.data?.message || "Erro ao salvar. Tente novamente.";
      // CNPJ que já é de outro escritório: o aviso aparece no próprio campo.
      if (err?.response?.status === 409) {
        campos.marcar("cnpj", msg);
        return;
      }
      setFormError(msg);
      showToast('error', msg);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (item: Escritorio) => {
    setConfirmDialog({
      open: true,
      label: item.escritorio,
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.delete(`/v1/escritorios/${item.id}`);
            if (empresaSelecionada) load(empresaSelecionada.id);
            showToast('success', `"${item.escritorio}" excluído com sucesso!`);
          } catch {
            showToast('error', 'Erro ao excluir. Tente novamente.');
          }
        } finally {
          setConfirmDialog((prev) => ({ ...prev, open: false }));
        }
      },
    });
  };

  const nomeEmpresa = (e: Empresa) => e.razaoSocial;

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
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">Escritórios</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {items.length} escritório(s) cadastrado(s)
          </p>
        </div>
        <div className="flex items-center gap-3">
          {/* Seletor de empresa — sempre visível */}
          <div className="flex flex-col items-end gap-0.5">
            <span className="text-2xs font-semibold uppercase tracking-wide text-brand-600 dark:text-brand-400">
              Empresa
            </span>
            {empresas.length > 0 ? (
              <div className="relative">
                <Building size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-brand-500 pointer-events-none" />
                <select
                  value={empresaSelecionada?.id ?? ''}
                  onChange={e => {
                    const found = empresas.find(emp => emp.id === Number(e.target.value));
                    setEmpresaSelecionada(found || null);
                  }}
                  className="pl-7 pr-7 py-2 text-sm font-medium border-2 border-brand-400 dark:border-brand-600 rounded-xl bg-white dark:bg-gray-800 text-brand-700 dark:text-brand-300 focus:outline-none focus:ring-2 focus:ring-brand-500 appearance-none cursor-pointer shadow-sm"
                >
                  {empresas.map(emp => (
                    <option key={emp.id} value={emp.id}>
                      {nomeEmpresa(emp)}{emp.principal ? ' ★' : ''}
                    </option>
                  ))}
                </select>
                <ChevronDown size={12} className="absolute right-2 top-1/2 -translate-y-1/2 text-brand-500 pointer-events-none" />
              </div>
            ) : (
              <a
                href="/cadastros/empresas"
                className="flex items-center gap-1.5 px-3 py-2 text-sm border-2 border-dashed border-brand-400 dark:border-brand-600 rounded-xl text-brand-600 dark:text-brand-400 hover:bg-brand-50 dark:hover:bg-brand-900/20 transition"
              >
                <Building size={14} />
                Cadastrar empresa primeiro
              </a>
            )}
          </div>
          {pode.canCreate && <button
            onClick={empresaSelecionada ? openCreate : () => showToast("error", "Selecione uma empresa antes de cadastrar um escritório.")}
            disabled={!empresaSelecionada}
            title={!empresaSelecionada ? "Selecione uma empresa primeiro" : undefined}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl transition text-sm font-medium ${empresaSelecionada ? "bg-brand-600 hover:bg-brand-700 text-white cursor-pointer" : "bg-gray-300 dark:bg-gray-700 text-gray-400 dark:text-gray-500 cursor-not-allowed"}`}
          >
            <Plus size={16} />
            Novo
          </button>}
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

      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
        {loading ? (
          <EsqueletoTabela colunas={3} />
        ) : erroCarga ? (
          <ErroCarregamento aoTentarDeNovo={() => load()} />
        ) : items.length === 0 ? (
          <ListaVazia icone={<Building size={36} strokeWidth={1.5} />} titulo="Nenhum escritório cadastrado" descricao={empresaSelecionada ? `Nenhum escritório encontrado para ${nomeEmpresa(empresaSelecionada)}` : undefined} acao={pode.canCreate ? { rotulo: "Cadastrar escritório", aoClicar: empresaSelecionada ? openCreate : () => showToast("error", "Selecione uma empresa antes de cadastrar um escritório.") } : undefined} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  {([["Nome do Escritório", "escritorio"], ["CNPJ", "cnpj"], ["Telefone", "telefone"], ["Id", null], ["Ações", null]] as [string, string | null][]).map(([h, campo]) => (
                    <ThOrdenavel key={h} ordem={ordem} campo={campo} className={h === "Id" ? thIdCls : h === "Ações" ? thAcoesCls : "px-3 py-4 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider text-left"}>
                      {h}
                    </ThOrdenavel>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {paginatedItems.map((item) => (
                  <tr key={item.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/50 transition">
                    <td className="px-3 py-3 text-sm font-medium text-gray-800 dark:text-white">{item.escritorio}</td>
                    <td className="px-3 py-3 text-sm text-gray-500 dark:text-gray-400">{item.cnpj || "—"}</td>
                    <td className="px-3 py-3 text-sm text-gray-500 dark:text-gray-400">{item.telefone || "—"}</td>
                    <td className={tdIdCls}><IdBadge id={item.id} /></td>
                    <td className={tdAcoesCls}>
                      <div className="flex items-center justify-end gap-2">
                        <button onClick={() => openEdit(item)} className={iconBtnCls} title="Editar">
                          <Pencil size={15} />
                        </button>
                        {pode.canDelete && <button onClick={() => handleDelete(item)} className={iconBtnCls} title="Excluir">
                          <Trash2 size={15} />
                        </button>}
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
              <div>
                <h2 className="text-lg font-semibold text-gray-800 dark:text-white">
                  {editing ? "Editar Escritório" : "Novo Escritório"}
                </h2>
                {empresaSelecionada && (
                  <p className="text-xs text-gray-400 mt-0.5">{nomeEmpresa(empresaSelecionada)}</p>
                )}
              </div>
              <button aria-label="Fechar" onClick={closeModal} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSave} noValidate className="p-6 space-y-4">
              {formError && (
                <div className="bg-red-50 dark:bg-red-900/20 text-red-600 text-sm rounded-xl p-3">{formError}</div>
              )}

              {/* Nome */}
              <div>
                <label htmlFor="escritorios-nome-do-escritorio" className={labelCls}>Nome do Escritório *</label>
                <input id="escritorios-nome-do-escritorio" required value={form.escritorio} onChange={setField("escritorio")} placeholder="Nome do escritório" {...campos.props("escritorio")} className={campos.cls("escritorio", inputCls)} />
                <MensagemCampo campos={campos} nome="escritorio" />
              </div>

              {/* CNPJ | Inscrição Estadual | Inscrição Municipal */}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label htmlFor="escritorios-cnpj" className={labelCls}>CNPJ</label>
                  <input id="escritorios-cnpj"
                    value={form.cnpj || ''}
                    onChange={(e) => setForm((p) => ({ ...p, cnpj: maskCnpj(e.target.value) }))}
                    placeholder="00.000.000/0000-00"
                    {...campos.props("cnpj")}
                    onBlur={() => campos.avisar("cnpj", conferirCnpj())}
                    className={campos.cls("cnpj", inputCls)}
                  />
                  <MensagemCampo campos={campos} nome="cnpj" />
                </div>
                <div>
                  <label htmlFor="escritorios-inscricao-estadual" className={labelCls}>Inscrição Estadual</label>
                  <input id="escritorios-inscricao-estadual" value={form.inscricaoEstadual || ''} onChange={setField("inscricaoEstadual")} className={inputCls} />
                </div>
                <div>
                  <label htmlFor="escritorios-inscricao-municipal" className={labelCls}>Inscrição Municipal</label>
                  <input id="escritorios-inscricao-municipal" value={form.inscricaoMunicipal || ''} onChange={setField("inscricaoMunicipal")} className={inputCls} />
                </div>
              </div>

              {/* CEP | Endereço | Número */}
              <div className="grid grid-cols-12 gap-3">
                <div className="col-span-2">
                  <label htmlFor="escritorios-cep" className={labelCls}>
                    CEP {cepLoading && <span className="text-brand-500 normal-case text-3xs">buscando...</span>}
                  </label>
                  <input id="escritorios-cep"
                    value={form.cep || ''}
                    onChange={(e) => {
                      const masked = maskCep(e.target.value);
                      setForm((p) => ({ ...p, cep: masked }));
                    }}
                    onBlur={(e) => buscarCep(e.target.value)}
                    placeholder="00000-000"
                    maxLength={9}
                    className={inputCls}
                  />
                </div>
                <div className="col-span-8">
                  <label htmlFor="escritorios-endereco" className={labelCls}>Endereço</label>
                  <input id="escritorios-endereco" value={form.endereco || ''} onChange={setField("endereco")} placeholder="Rua, Av., etc." className={inputCls} />
                </div>
                <div className="col-span-2">
                  <label htmlFor="escritorios-numero" className={labelCls}>Número</label>
                  <input id="escritorios-numero" value={form.numero || ''} onChange={setField("numero")} className={inputCls} />
                </div>
              </div>

              {/* Complemento | Bairro */}
              <div className="grid grid-cols-12 gap-3">
                <div className="col-span-7">
                  <label htmlFor="escritorios-complemento" className={labelCls}>Complemento</label>
                  <input id="escritorios-complemento" value={form.complemento || ''} onChange={setField("complemento")} className={inputCls} />
                </div>
                <div className="col-span-5">
                  <label htmlFor="escritorios-bairro" className={labelCls}>Bairro</label>
                  <input id="escritorios-bairro" value={form.bairro || ''} onChange={setField("bairro")} className={inputCls} />
                </div>
              </div>

              {/* UF | Cidade | Código do Município | CNAE */}
              <div className="grid grid-cols-12 gap-3">
                <div className="col-span-2">
                  <label htmlFor="escritorios-uf" className={labelCls}>UF</label>
                  <input id="escritorios-uf" value={form.uf || ''} onChange={setField("uf")} placeholder="DF" maxLength={2} className={inputCls} />
                </div>
                <div className="col-span-4">
                  <label htmlFor="escritorios-cidade" className={labelCls}>Cidade</label>
                  <input id="escritorios-cidade" value={form.cidade || ''} onChange={setField("cidade")} className={inputCls} />
                </div>
                <div className="col-span-3">
                  <label htmlFor="escritorios-codigo-do-municipio" className={labelCls}>Código do Município</label>
                  <input id="escritorios-codigo-do-municipio" value={form.codMunicipio || ''} onChange={setField("codMunicipio")} className={inputCls} />
                </div>
                <div className="col-span-3">
                  <div className="flex items-center gap-1 mb-1">
                    <label className={labelCls} style={{ marginBottom: 0 }}>CNAE</label>
                    <a
                      href="https://cnae.ibge.gov.br/"
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Consultar tabela CNAE no IBGE"
                      className="flex items-center justify-center w-4 h-4 rounded-full bg-brand-500 text-white text-2xs font-bold leading-none hover:bg-brand-700 transition"
                    >
                      ?
                    </a>
                  </div>
                  <input value={form.cnae || ''} onChange={setField("cnae")} placeholder="0000-0/00" className={inputCls} />
                </div>
              </div>

              {/* Telefone | eMail */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="escritorios-telefone" className={labelCls}>Telefone</label>
                  <input id="escritorios-telefone"
                    value={form.telefone || ''}
                    onChange={(e) => setForm((p) => ({ ...p, telefone: maskPhone(e.target.value) }))}
                    placeholder="(61) 99999-9999"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label htmlFor="escritorios-email" className={labelCls}>eMail</label>
                  <input id="escritorios-email" type="email" value={form.email || ''} onChange={setField("email")} placeholder="email@escritorio.com" {...campos.props("email")} className={campos.cls("email", inputCls)} />
                  <MensagemCampo campos={campos} nome="email" />
                </div>
              </div>
              <div className="flex gap-3 pt-2">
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
    </div>
  );
};

export default EscritoriosPage;
