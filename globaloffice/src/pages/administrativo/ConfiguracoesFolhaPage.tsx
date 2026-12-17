/*
 * ConfiguracoesFolhaPage — CRUD de configurações de folha.
 * Modal dividido: esquerda = campos, direita = simulação ao vivo editável.
 */

import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { api } from "../../services/api";
import { useToast } from "../../hooks/useToast";
import { usePagination } from "../../hooks/usePagination";
import { ConfirmDialog } from "../../components/common/ConfirmDialog";
import { useConfirmDialog } from "../../hooks/useConfirmDialog";
import { Toast } from "../../components/common/Toast";
import { Pagination } from "../../components/common/Pagination";
import { IdBadge } from "../../components/common/IdBadge";
import {
  inputCls, labelCls,
  btnPrimaryCls, btnSecondaryCls,
  iconBtnCls,
  modalOverlayCls, modalHeaderCls, modalTitleCls, modalFooterCls,
  thCls, tdCls, trRowCls, tableCardCls,
  thIdCls, tdIdCls, thAcoesCls, tdAcoesCls,
} from "../../styles/form";
import { Plus, Pencil, Trash2, Loader2, Search, X, ImageIcon, Minus } from "lucide-react";
import { Janela } from "../../components/ui/Janela";
import { ListaVazia } from "../../components/ui/ListaVazia";
import { EsqueletoTabela } from "../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../components/ui/ErroCarregamento";
import { useErrosCampos } from "../../hooks/useErrosCampos";
import { MensagemCampo } from "../../components/ui/MensagemCampo";
import { useOrdenacao } from "../../hooks/useOrdenacao";
import { ThOrdenavel } from "../../components/ui/ThOrdenavel";
import { useEstadoNaUrl } from "../../hooks/useEstadoNaUrl";
import { usePermission } from "../../hooks/usePermission";

interface ConfigFolha {
  id: number;
  nome: string;
  marcaDagua?: string | null;
  marcaDaguaImg?: string | null;
  marcaDaguaImgTamanho?: number | null;
  cabecalho?: string | null;
  cabecalhoImg?: string | null;
  cabecalhoImgAltura?: number | null;
  rodape?: string | null;
  rodapeImg?: string | null;
  rodapeImgAltura?: number | null;
}

const DEFAULT_SIZES = { cabecalhoImgAltura: 80, rodapeImgAltura: 80, marcaDaguaImgTamanho: 160 };

const emptyForm = (): ConfigFolha => ({
  id: 0,
  nome: "",
  marcaDagua: "",
  marcaDaguaImg: "",
  marcaDaguaImgTamanho: DEFAULT_SIZES.marcaDaguaImgTamanho,
  cabecalho: "",
  cabecalhoImg: "",
  cabecalhoImgAltura: DEFAULT_SIZES.cabecalhoImgAltura,
  rodape: "",
  rodapeImg: "",
  rodapeImgAltura: DEFAULT_SIZES.rodapeImgAltura,
});

const readImgFile = (file: File): Promise<string> =>
  new Promise((res) => {
    const r = new FileReader();
    r.onload = (e) => res(e.target?.result as string ?? "");
    r.readAsDataURL(file);
  });

function SizeControl({ value, onChange, min = 30, max = 300, step = 10 }: {
  value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number;
}) {
  return (
    <div className="flex items-center gap-2 mt-1">
      <button aria-label="Diminuir" type="button" onClick={() => onChange(Math.max(min, value - step))}
        className="w-6 h-6 rounded-full border border-gray-200 dark:border-gray-600 flex items-center justify-center text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700">
        <Minus size={10} />
      </button>
      <input type="range" min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="flex-1 h-1 accent-brand-600 cursor-pointer" />
      <button aria-label="Adicionar" type="button" onClick={() => onChange(Math.min(max, value + step))}
        className="w-6 h-6 rounded-full border border-gray-200 dark:border-gray-600 flex items-center justify-center text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700">
        <Plus size={10} />
      </button>
      <span className="text-xs text-gray-400 w-10 text-right">{value}px</span>
    </div>
  );
}

function PagePreview({ form, onCabecalhoChange, onRodapeChange, onMarcaChange }: {
  form: ConfigFolha;
  onCabecalhoChange: (v: string) => void;
  onRodapeChange: (v: string) => void;
  onMarcaChange: (v: string) => void;
}) {
  const cabRef = useRef<HTMLDivElement>(null);
  const rodRef = useRef<HTMLDivElement>(null);
  const marcaRef = useRef<HTMLDivElement>(null);

  // Sync form → preview when focus is elsewhere
  useEffect(() => {
    if (cabRef.current && document.activeElement !== cabRef.current) {
      cabRef.current.innerText = form.cabecalho ?? "";
    }
  }, [form.cabecalho]);
  useEffect(() => {
    if (rodRef.current && document.activeElement !== rodRef.current) {
      rodRef.current.innerText = form.rodape ?? "";
    }
  }, [form.rodape]);
  useEffect(() => {
    if (marcaRef.current && document.activeElement !== marcaRef.current) {
      marcaRef.current.innerText = form.marcaDagua ?? "";
    }
  }, [form.marcaDagua]);

  const cabAltura = form.cabecalhoImgAltura ?? DEFAULT_SIZES.cabecalhoImgAltura;
  const rodAltura = form.rodapeImgAltura ?? DEFAULT_SIZES.rodapeImgAltura;
  const marcaTam = form.marcaDaguaImgTamanho ?? DEFAULT_SIZES.marcaDaguaImgTamanho;
  const temCab = !!(form.cabecalho || form.cabecalhoImg);
  const temRod = !!(form.rodape || form.rodapeImg);
  const temMarca = !!(form.marcaDagua || form.marcaDaguaImg);

  return (
    <div className="flex flex-col h-full">
      <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-3">
        Simulação — edite os textos diretamente na prévia
      </p>
      <div className="flex-1 overflow-auto bg-gray-200 dark:bg-gray-900 rounded-xl p-4 flex items-start justify-center">
        {/* Folha A4 simulada */}
        <div className="bg-white shadow-xl border border-gray-200 relative w-full" style={{ minHeight: 560, maxWidth: 420 }}>

          {/* Cabeçalho */}
          <div className={`flex items-center gap-2 px-4 py-2 border-b border-gray-200 min-h-[${cabAltura + 16}px]`}
            style={{ minHeight: cabAltura + 16 }}>
            {form.cabecalhoImg && (
              <img src={form.cabecalhoImg} alt="Cabeçalho"
                style={{ height: cabAltura, objectFit: "contain", flexShrink: 0 }} />
            )}
            <div
              ref={cabRef}
              contentEditable
              suppressContentEditableWarning
              onInput={() => cabRef.current && onCabecalhoChange(cabRef.current.innerText)}
              className="text-xs text-gray-600 flex-1 outline-none focus:bg-blue-50 rounded px-1 min-h-[20px] whitespace-pre-wrap"
              style={{ fontFamily: "Arial, sans-serif" }}
              data-placeholder="Texto do cabeçalho..."
            />
            {!temCab && (
              <span className="text-xs text-gray-300 italic absolute left-4 top-3 pointer-events-none">
                Sem cabeçalho configurado
              </span>
            )}
          </div>

          {/* Corpo com marca d'água */}
          <div className="relative px-6 py-4 text-xs text-gray-400 leading-6" style={{ minHeight: 320 }}>
            {/* Marca d'água */}
            {temMarca && (
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none" style={{ opacity: 0.1 }}>
                {form.marcaDaguaImg && (
                  <img src={form.marcaDaguaImg} alt=""
                    style={{ width: marcaTam, height: marcaTam, objectFit: "contain" }} />
                )}
                {form.marcaDagua && (
                  <span style={{ fontSize: Math.max(16, marcaTam / 4), color: "#000", whiteSpace: "nowrap" }}>
                    {form.marcaDagua}
                  </span>
                )}
              </div>
            )}

            {/* Texto de exemplo do corpo */}
            <p className="text-gray-300 text-2xs leading-5 select-none">
              Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.
              Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.
              Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur.
            </p>

            {/* Marca d'água — zona editável de texto (com pointer-events) */}
            {form.marcaDagua !== null && form.marcaDagua !== undefined && (
              <div className="mt-4">
                <span className="text-2xs text-gray-400 block mb-1">Texto da marca d'água:</span>
                <div
                  ref={marcaRef}
                  contentEditable
                  suppressContentEditableWarning
                  onInput={() => marcaRef.current && onMarcaChange(marcaRef.current.innerText)}
                  className="text-xs text-gray-500 outline-none focus:bg-blue-50 rounded px-2 py-1 border border-dashed border-gray-200 min-h-[24px] whitespace-pre-wrap"
                />
              </div>
            )}
          </div>

          {/* Rodapé */}
          <div className="flex items-center gap-2 px-4 py-2 border-t border-gray-200"
            style={{ minHeight: rodAltura + 16 }}>
            {form.rodapeImg && (
              <img src={form.rodapeImg} alt="Rodapé"
                style={{ height: rodAltura, objectFit: "contain", flexShrink: 0 }} />
            )}
            <div
              ref={rodRef}
              contentEditable
              suppressContentEditableWarning
              onInput={() => rodRef.current && onRodapeChange(rodRef.current.innerText)}
              className="text-xs text-gray-600 flex-1 outline-none focus:bg-blue-50 rounded px-1 min-h-[20px] whitespace-pre-wrap"
              style={{ fontFamily: "Arial, sans-serif" }}
            />
            {!temRod && (
              <span className="text-xs text-gray-300 italic absolute left-4 bottom-3 pointer-events-none">
                Sem rodapé configurado
              </span>
            )}
          </div>
        </div>
      </div>
      <p className="text-theme-xs text-gray-400 mt-2 text-center">
        Clique no cabeçalho, rodapé ou texto da marca d'água para editar diretamente
      </p>
    </div>
  );
}

export default function ConfiguracoesFolhaPage() {
  const pode = usePermission("conf-folha");
  const [items, setItems] = useState<ConfigFolha[]>([]);
  const [loading, setLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useEstadoNaUrl<string>("busca", "");
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<ConfigFolha>(emptyForm());
  const imgMarcaRef = useRef<HTMLInputElement>(null);
  const imgCabecalhoRef = useRef<HTMLInputElement>(null);
  const imgRodapeRef = useRef<HTMLInputElement>(null);
  const { toast, showToast } = useToast();
  // Erros de preenchimento aparecem junto do campo (borda em destaque e cursor no campo).
  const campos = useErrosCampos();
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();

  const loadData = useCallback(() => {
    setLoading(true);
    setErroCarga(false);
    api.get("/v1/administrativo/documentos/folhas")
      .then((r) => setItems(Array.isArray(r.data) ? r.data : (r.data?.data ?? [])))
      .catch(() => setErroCarga(true))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const filtered = useMemo(() =>
    search ? items.filter((i) => i.nome.toLowerCase().includes(search.toLowerCase())) : items,
    [items, search]
  );

  const ordem = useOrdenacao(filtered);
  const { page, setPage, totalPages, paginatedItems, total, pageSize } = usePagination(ordem.itens, undefined, { naUrl: true });

  const setF = <K extends keyof ConfigFolha>(k: K, v: ConfigFolha[K]) =>
    setForm((p) => ({ ...p, [k]: v }));

  const openNew = () => { setForm(emptyForm()); campos.limparTodos(); setModalOpen(true); };

  const openEdit = (item: ConfigFolha) => {
    setForm({
      ...item,
      marcaDagua: item.marcaDagua ?? "",
      marcaDaguaImg: item.marcaDaguaImg ?? "",
      marcaDaguaImgTamanho: item.marcaDaguaImgTamanho ?? DEFAULT_SIZES.marcaDaguaImgTamanho,
      cabecalho: item.cabecalho ?? "",
      cabecalhoImg: item.cabecalhoImg ?? "",
      cabecalhoImgAltura: item.cabecalhoImgAltura ?? DEFAULT_SIZES.cabecalhoImgAltura,
      rodape: item.rodape ?? "",
      rodapeImg: item.rodapeImg ?? "",
      rodapeImgAltura: item.rodapeImgAltura ?? DEFAULT_SIZES.rodapeImgAltura,
    });
    campos.limparTodos(); setModalOpen(true);
  };

  const closeModal = () => setModalOpen(false);

  const handleSave = async () => {
    if (!form.nome.trim()) { campos.marcar("nome", "Informe o nome da configuração."); return; }
    const payload = {
      nome: form.nome,
      marcaDagua: form.marcaDagua || null,
      marcaDaguaImg: form.marcaDaguaImg || null,
      marcaDaguaImgTamanho: form.marcaDaguaImgTamanho ?? DEFAULT_SIZES.marcaDaguaImgTamanho,
      cabecalho: form.cabecalho || null,
      cabecalhoImg: form.cabecalhoImg || null,
      cabecalhoImgAltura: form.cabecalhoImgAltura ?? DEFAULT_SIZES.cabecalhoImgAltura,
      rodape: form.rodape || null,
      rodapeImg: form.rodapeImg || null,
      rodapeImgAltura: form.rodapeImgAltura ?? DEFAULT_SIZES.rodapeImgAltura,
    };
    setSaving(true);
    try {
      if (form.id) {
        await api.put(`/v1/administrativo/documentos/folhas/${form.id}`, payload);
        showToast("success", "Configuração atualizada");
      } else {
        await api.post("/v1/administrativo/documentos/folhas", payload);
        showToast("success", "Configuração criada");
      }
      closeModal();
      loadData();
    } catch {
      showToast("error", "Erro ao salvar");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = useCallback((id: number) => {
    askConfirm({
      message: "Deseja excluir esta configuração de folha?",
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.delete(`/v1/administrativo/documentos/folhas/${id}`);
            setItems((prev) => prev.filter((i) => i.id !== id));
            showToast("success", "Configuração excluída");
          } catch {
            showToast("error", "Erro ao excluir");
          }
        } finally {
          closeDialog();
        }
      },
    });
  }, [showToast, askConfirm, closeDialog]);

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-semibold text-gray-800 dark:text-white">Configurações de Folha</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {total} configuração{total !== 1 ? "s" : ""} — cabeçalho, rodapé e marca d'água reutilizáveis nos templates
          </p>
        </div>
        {pode.canCreate && <button onClick={openNew} className={btnPrimaryCls}><Plus size={16} /> Novo</button>}
      </div>

      {/* Search */}
      <div className="relative w-full">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input className={`${inputCls} pl-9 pr-8`} placeholder="Buscar por nome..."
          value={search} onChange={(e) => setSearch(e.target.value)} />
        {search && (
          <button aria-label="Limpar" onClick={() => setSearch("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
            <X size={13} />
          </button>
        )}
      </div>

      {/* Tabela */}
      <div className={tableCardCls}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 dark:bg-gray-700">
              <tr>
                <ThOrdenavel ordem={ordem} campo="nome" className={thCls}>Nome</ThOrdenavel>
                <th className={thCls}>Marca d'água</th>
                <th className={thCls}>Cabeçalho</th>
                <th className={thCls}>Rodapé</th>
                <th className={thIdCls}>Id</th>
                <th className={thAcoesCls}>Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {loading ? (
                <EsqueletoTabela comoLinhas colunas={6} />
              ) : erroCarga ? (
                <ErroCarregamento comoLinha colunas={6} aoTentarDeNovo={() => loadData()} />
              ) : paginatedItems.length === 0 ? (
                <ListaVazia comoLinha colunas={6} titulo="Nenhuma configuração cadastrada" acao={{ rotulo: "Cadastrar configuração", aoClicar: openNew }} filtro={search.trim() ? { termo: search, aoLimpar: () => setSearch("") } : undefined} />
              ) : (
                paginatedItems.map((item) => (
                  <tr key={item.id} className={trRowCls}>
                    <td className={`${tdCls} font-medium`}>{item.nome}</td>
                    <td className={tdCls}>
                      <div className="flex items-center gap-1.5">
                        {item.marcaDaguaImg && <img src={item.marcaDaguaImg} alt="" className="h-5 rounded object-contain border border-gray-200" />}
                        <span className="text-xs text-gray-500 truncate max-w-[120px]">{item.marcaDagua || (item.marcaDaguaImg ? "imagem" : "—")}</span>
                      </div>
                    </td>
                    <td className={tdCls}>
                      <div className="flex items-center gap-1.5">
                        {item.cabecalhoImg && <img src={item.cabecalhoImg} alt="" className="h-5 rounded object-contain border border-gray-200" />}
                        <span className="text-xs text-gray-500 truncate max-w-[120px]">{item.cabecalho || (item.cabecalhoImg ? "imagem" : "—")}</span>
                      </div>
                    </td>
                    <td className={tdCls}>
                      <div className="flex items-center gap-1.5">
                        {item.rodapeImg && <img src={item.rodapeImg} alt="" className="h-5 rounded object-contain border border-gray-200" />}
                        <span className="text-xs text-gray-500 truncate max-w-[120px]">{item.rodape || (item.rodapeImg ? "imagem" : "—")}</span>
                      </div>
                    </td>
                    <td className={tdIdCls}><IdBadge id={item.id} /></td>
                    <td className={tdAcoesCls}>
                      <div className="flex items-center gap-1 flex-nowrap">
                        <button className={iconBtnCls} title="Editar" onClick={() => openEdit(item)}><Pencil size={14} /></button>
                        {pode.canDelete && <button className={iconBtnCls} title="Excluir" onClick={() => handleDelete(item.id)}><Trash2 size={14} /></button>}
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

      <ConfirmDialog
        open={dialog.open} title={dialog.title} message={dialog.message}
        confirmLabel={dialog.confirmLabel} variant={dialog.variant}
        onConfirm={dialog.onConfirm} onCancel={closeDialog}
      />

      {/* Modal — layout dois painéis */}
      {modalOpen && (
        <Janela aoFechar={closeModal} className={modalOverlayCls}>
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl flex flex-col"
            style={{ width: "min(95vw, 1100px)", height: "calc(100vh - 48px)" }}>

            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>{form.id ? "Editar Configuração" : "Nova Configuração de Folha"}</h2>
              <button aria-label="Fechar" onClick={closeModal} className={iconBtnCls}><X size={18} /></button>
            </div>

            {/* Corpo dois painéis */}
            <div className="flex flex-1 min-h-0 overflow-hidden">

              {/* Painel esquerdo — campos */}
              <div className="w-80 flex-shrink-0 border-r border-gray-100 dark:border-gray-700 overflow-y-auto p-5 space-y-5">

                {/* Nome */}
                <div>
                  <label htmlFor="configuracoes-folha-nome-da-configuracao" className={labelCls}>Nome da configuração <span className="text-red-500">*</span></label>
                  <input id="configuracoes-folha-nome-da-configuracao" {...campos.props("nome")} className={campos.cls("nome", inputCls)} value={form.nome}
                    onChange={(e) => setF("nome", e.target.value)}
                    placeholder="Ex: Papel Timbrado, CONFIDENCIAL..." />
                  <MensagemCampo campos={campos} nome="nome" />
                </div>

                {/* Cabeçalho */}
                <div className="space-y-2">
                  <label htmlFor="configuracoes-folha-cabecalho" className={`${labelCls} !text-brand-600`}>Cabeçalho</label>
                  <textarea id="configuracoes-folha-cabecalho" className={`${inputCls} resize-none`} rows={2} value={form.cabecalho ?? ""}
                    onChange={(e) => setF("cabecalho", e.target.value)}
                    placeholder="Texto do cabeçalho..." />
                  <div className="flex items-center gap-2 flex-wrap">
                    <button type="button" onClick={() => imgCabecalhoRef.current?.click()}
                      className="text-xs px-2 py-1 rounded-lg border border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-400 hover:bg-gray-50 flex items-center gap-1">
                      <ImageIcon size={12} /> {form.cabecalhoImg ? "Trocar" : "Adicionar imagem"}
                    </button>
                    {form.cabecalhoImg && (
                      <>
                        <img src={form.cabecalhoImg} alt="" className="h-7 rounded border border-gray-200 object-contain" />
                        <button aria-label="Fechar" type="button" onClick={() => setF("cabecalhoImg", "")}
                          className="text-gray-400 hover:text-brand-600"><X size={12} /></button>
                      </>
                    )}
                  </div>
                  {form.cabecalhoImg && (
                    <div>
                      <span className="text-xs text-gray-400">Altura da imagem</span>
                      <SizeControl
                        value={form.cabecalhoImgAltura ?? DEFAULT_SIZES.cabecalhoImgAltura}
                        onChange={(v) => setF("cabecalhoImgAltura", v)}
                        min={20} max={200} step={5}
                      />
                    </div>
                  )}
                  <input ref={imgCabecalhoRef} type="file" accept="image/*" className="hidden"
                    onChange={async (e) => { const f = e.target.files?.[0]; if (f) setF("cabecalhoImg", await readImgFile(f)); e.target.value = ""; }} />
                </div>

                {/* Rodapé */}
                <div className="space-y-2">
                  <label htmlFor="configuracoes-folha-rodape" className={`${labelCls} !text-brand-600`}>Rodapé</label>
                  <textarea id="configuracoes-folha-rodape" className={`${inputCls} resize-none`} rows={2} value={form.rodape ?? ""}
                    onChange={(e) => setF("rodape", e.target.value)}
                    placeholder="Texto do rodapé..." />
                  <div className="flex items-center gap-2 flex-wrap">
                    <button type="button" onClick={() => imgRodapeRef.current?.click()}
                      className="text-xs px-2 py-1 rounded-lg border border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-400 hover:bg-gray-50 flex items-center gap-1">
                      <ImageIcon size={12} /> {form.rodapeImg ? "Trocar" : "Adicionar imagem"}
                    </button>
                    {form.rodapeImg && (
                      <>
                        <img src={form.rodapeImg} alt="" className="h-7 rounded border border-gray-200 object-contain" />
                        <button aria-label="Fechar" type="button" onClick={() => setF("rodapeImg", "")}
                          className="text-gray-400 hover:text-brand-600"><X size={12} /></button>
                      </>
                    )}
                  </div>
                  {form.rodapeImg && (
                    <div>
                      <span className="text-xs text-gray-400">Altura da imagem</span>
                      <SizeControl
                        value={form.rodapeImgAltura ?? DEFAULT_SIZES.rodapeImgAltura}
                        onChange={(v) => setF("rodapeImgAltura", v)}
                        min={20} max={200} step={5}
                      />
                    </div>
                  )}
                  <input ref={imgRodapeRef} type="file" accept="image/*" className="hidden"
                    onChange={async (e) => { const f = e.target.files?.[0]; if (f) setF("rodapeImg", await readImgFile(f)); e.target.value = ""; }} />
                </div>

                {/* Marca d'água */}
                <div className="space-y-2">
                  <label htmlFor="configuracoes-folha-marca-d-agua" className={`${labelCls} !text-brand-600`}>Marca d'água</label>
                  <input id="configuracoes-folha-marca-d-agua" className={inputCls} value={form.marcaDagua ?? ""}
                    onChange={(e) => setF("marcaDagua", e.target.value)}
                    placeholder="Ex: CONFIDENCIAL, RASCUNHO..." maxLength={100} />
                  <div className="flex items-center gap-2 flex-wrap">
                    <button type="button" onClick={() => imgMarcaRef.current?.click()}
                      className="text-xs px-2 py-1 rounded-lg border border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-400 hover:bg-gray-50 flex items-center gap-1">
                      <ImageIcon size={12} /> {form.marcaDaguaImg ? "Trocar" : "Adicionar imagem"}
                    </button>
                    {form.marcaDaguaImg && (
                      <>
                        <img src={form.marcaDaguaImg} alt="" className="h-7 rounded border border-gray-200 object-contain" />
                        <button aria-label="Fechar" type="button" onClick={() => setF("marcaDaguaImg", "")}
                          className="text-gray-400 hover:text-brand-600"><X size={12} /></button>
                      </>
                    )}
                  </div>
                  {form.marcaDaguaImg && (
                    <div>
                      <span className="text-xs text-gray-400">Tamanho da imagem</span>
                      <SizeControl
                        value={form.marcaDaguaImgTamanho ?? DEFAULT_SIZES.marcaDaguaImgTamanho}
                        onChange={(v) => setF("marcaDaguaImgTamanho", v)}
                        min={40} max={400} step={10}
                      />
                    </div>
                  )}
                  <input ref={imgMarcaRef} type="file" accept="image/*" className="hidden"
                    onChange={async (e) => { const f = e.target.files?.[0]; if (f) setF("marcaDaguaImg", await readImgFile(f)); e.target.value = ""; }} />
                </div>
              </div>

              {/* Painel direito — simulação */}
              <div className="flex-1 min-w-0 p-5 flex flex-col">
                <PagePreview
                  form={form}
                  onCabecalhoChange={(v) => setF("cabecalho", v)}
                  onRodapeChange={(v) => setF("rodape", v)}
                  onMarcaChange={(v) => setF("marcaDagua", v)}
                />
              </div>
            </div>

            <div className={modalFooterCls}>
              <button onClick={closeModal} className={btnSecondaryCls}>Cancelar</button>
              {(form.id ? pode.canEdit : pode.canCreate) && <button onClick={handleSave} disabled={saving} className={btnPrimaryCls}>
                {saving && <Loader2 size={14} className="animate-spin" />} Gravar
              </button>}
            </div>
          </div>
        </Janela>
      )}
    </div>
  );
}
