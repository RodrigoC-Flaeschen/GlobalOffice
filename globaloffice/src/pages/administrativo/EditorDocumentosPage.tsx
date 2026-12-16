/*
 * EditorDocumentosPage — Gerenciamento de templates de documentos
 * CRUD de templates com editor rich-text (contentEditable).
 * Dropdown de variáveis para inserção rápida no cursor.
 * Endpoint CRUD: /v1/administrativo/documentos/templates
 */

import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { api } from "../../services/api";
import { useToast } from "../../hooks/useToast";
import { usePagination } from "../../hooks/usePagination";
import { ConfirmDialog } from "../../components/common/ConfirmDialog";
import { useConfirmDialog } from "../../hooks/useConfirmDialog";
import { Toast } from "../../components/common/Toast";
import { Pagination } from "../../components/common/Pagination";
import {
  inputCls, labelCls,
  btnPrimaryCls, btnSecondaryCls,
  iconBtnCls,
  modalOverlayCls, modalHeaderCls, modalTitleCls, modalFooterCls,
  thCls, tdCls, trRowCls, tableCardCls,
  thIdCls, tdIdCls, thAcoesCls, tdAcoesCls,
} from "../../styles/form";
import {
  Plus, Pencil, Trash2, Loader2, Search, X,
  Bold, Italic, Underline, Strikethrough,
  AlignLeft, AlignCenter, AlignRight, AlignJustify,
  List, ListOrdered, Undo2, Redo2, ImageIcon, Link2, ChevronDown,
} from "lucide-react";
// ImageIcon mantido para o botão de inserção de imagem no editor
import { IdBadge } from "../../components/common/IdBadge";
import { htmlSeguroTrecho } from "../../utils/htmlSeguro";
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

interface Template {
  id: number;
  titulo: string;
  conteudo: string;
  configuracaoFolhaId?: number | null;
}

interface ConfigFolha {
  id: number;
  nome: string;
}

interface VarItem { label: string; value: string; separator?: boolean }
interface VarGrupo { label: string; vars: VarItem[] }

const VARIAVEIS_GRUPOS: VarGrupo[] = [
  {
    label: "Sistema",
    vars: [
      { label: "Data dd/mm/yyyy",    value: "{DATA}" },
      { label: "Data extenso",        value: "{DATA_EXTENSO}" },
      { label: "Hora hh:mm",          value: "{HORA}" },
      { label: "Hora hh:mm:ss",       value: "{HORA_COMPLETA}" },
      { label: "Mes-1 (mmm de aaaa)", value: "{MES_ANO}" },
    ],
  },
  {
    label: "Fatura/Boletos",
    vars: [
      { label: "Convênio",              value: "{CONVENIO}" },
      { label: "CPF/CNPJ",              value: "{CPF_CNPJ}" },
      { label: "Data de pagamento",     value: "{DATA_PAGAMENTO}" },
      { label: "Nome do cliente",       value: "{NOME_CLIENTE}" },
      { label: "Nosso número",          value: "{NOSSO_NUMERO}" },
      { label: "Valor",                 value: "{VALOR}" },
      { label: "Valor por extenso",     value: "{VALOR_EXTENSO}" },
      { label: "Valor pago",            value: "{VALOR_PAGO}" },
      { label: "Valor pago por extenso",value: "{VALOR_PAGO_EXTENSO}" },
      { label: "Vencimento",            value: "{VENCIMENTO}" },
      { label: "────── Fatura ──────",  value: "", separator: true },
      { label: "Chave NFSe",            value: "{CHAVE_NFSE}" },
      { label: "Nº da Fatura",          value: "{NUMERO_FATURA}" },
    ],
  },
  {
    label: "Clientes",
    vars: [
      { label: "Nome do cliente",       value: "{NOME_CLIENTE}" },
      { label: "CPF/CNPJ",              value: "{CPF_CNPJ}" },
      { label: "CPF/CNPJ (Formatado)",  value: "{CPF_CNPJ_FORMATADO}" },
      { label: "Endereço",              value: "{ENDERECO}" },
      { label: "Complemento",           value: "{COMPLEMENTO}" },
      { label: "Número",                value: "{NUMERO_END}" },
      { label: "Bairro",                value: "{BAIRRO}" },
      { label: "Cidade",                value: "{CIDADE}" },
      { label: "UF",                    value: "{UF}" },
      { label: "CEP",                   value: "{CEP}" },
      { label: "Telefone",              value: "{TELEFONE}" },
      { label: "Celular",               value: "{CELULAR}" },
      { label: "eMail",                 value: "{EMAIL}" },
      { label: "Assinatura do cliente", value: "{ASSINATURA_CLIENTE}" },
    ],
  },
  {
    label: "Processos",
    vars: [
      { label: "Nº do Processo",    value: "{NUMERO_PROCESSO}" },
      { label: "Objeto da ação",    value: "{OBJETO_ACAO}" },
      { label: "Tipo de ação",      value: "{TIPO_ACAO}" },
      { label: "Foro",              value: "{FORO}" },
      { label: "Data ajuizamento",  value: "{DATA_AJUIZAMENTO}" },
      { label: "Matéria",           value: "{MATERIA}" },
      { label: "Situação",          value: "{SITUACAO}" },
    ],
  },
  {
    label: "Cobranças (Gerar petição)",
    vars: [
      { label: "Nome do devedor",         value: "{NOME_DEVEDOR}" },
      { label: "CPF do devedor",          value: "{CPF_DEVEDOR}" },
      { label: "Matrícula",               value: "{MATRICULA}" },
      { label: "Endereço do devedor",     value: "{ENDERECO_DEVEDOR}" },
      { label: "Cidade do devedor",       value: "{CIDADE_DEVEDOR}" },
      { label: "UF do devedor",           value: "{UF_DEVEDOR}" },
      { label: "Valor da dívida",         value: "{VALOR_DIVIDA}" },
      { label: "Valor da dívida extenso", value: "{VALOR_DIVIDA_EXTENSO}" },
      { label: "Tabela da dívida",        value: "{TABELA_DIVIDA}" },
      { label: "Valor da causa",          value: "{VALOR_CAUSA}" },
      { label: "Valor da causa extenso",  value: "{VALOR_CAUSA_EXTENSO}" },
      { label: "Data do acordo",          value: "{DATA_ACORDO}" },
      { label: "Valor do acordo",         value: "{VALOR_ACORDO}" },
      { label: "Valor do acordo extenso", value: "{VALOR_ACORDO_EXTENSO}" },
      { label: "Parcelas do acordo",      value: "{TABELA_PARCELAS_ACORDO}" },
    ],
  },
  {
    label: "Comercial",
    vars: [
      { label: "Logo Cliente",       value: "{LOGO_CLIENTE}" },
      { label: "Tabela de Itens",    value: "{TABELA_ITENS}" },
      { label: "Valor total",        value: "{VALOR_TOTAL}" },
      { label: "Valor total extenso",value: "{VALOR_TOTAL_EXTENSO}" },
    ],
  },
];

export default function EditorDocumentosPage() {
  const pode = usePermission("editor-docs");
  const [items, setItems] = useState<Template[]>([]);
  const [loading, setLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useEstadoNaUrl<string>("busca", "");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Template | null>(null);
  const [titulo, setTitulo] = useState("");
  const [configuracaoFolhaId, setConfiguracaoFolhaId] = useState<string>("");
  const [folhas, setFolhas] = useState<ConfigFolha[]>([]);
  const editorRef = useRef<HTMLDivElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  const handleInsertImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editorRef.current) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      editorRef.current!.focus();
      document.execCommand("insertImage", false, ev.target?.result as string);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleInsertLink = () => {
    const url = window.prompt("Digite a URL do link:");
    if (!url) return;
    editorRef.current?.focus();
    document.execCommand("createLink", false, url);
    // Abre em nova aba
    const links = editorRef.current?.querySelectorAll("a:not([target])");
    links?.forEach(a => a.setAttribute("target", "_blank"));
  };
  const { toast, showToast } = useToast();
  // Erros de preenchimento aparecem junto do campo (borda em destaque e cursor no campo).
  const campos = useErrosCampos();
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();

  const loadData = useCallback(() => {
    setLoading(true);
    setErroCarga(false);
    api.get("/v1/administrativo/documentos/templates")
      .then((r) => setItems(Array.isArray(r.data) ? r.data : (r.data?.data ?? [])))
      .catch(() => setErroCarga(true))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  useEffect(() => {
    api.get("/v1/administrativo/documentos/folhas")
      .then((r) => setFolhas(Array.isArray(r.data) ? r.data : (r.data?.data ?? [])))
      .catch(() => {});
  }, []);

  const filtered = useMemo(() =>
    search
      ? items.filter((i) => i.titulo.toLowerCase().includes(search.toLowerCase()))
      : items,
    [items, search]
  );

  const ordem = useOrdenacao(filtered);
  const { page, setPage, totalPages, paginatedItems, total, pageSize } = usePagination(ordem.itens, undefined, { naUrl: true });

  const openNew = () => {
    setEditing(null);
    setTitulo("");
    setConfiguracaoFolhaId("");
    campos.limparTodos(); setModalOpen(true);
    setTimeout(() => {
      if (editorRef.current) editorRef.current.innerHTML = "";
    }, 50);
  };

  const openEdit = (t: Template) => {
    setEditing(t);
    setTitulo(t.titulo);
    setConfiguracaoFolhaId(t.configuracaoFolhaId ? String(t.configuracaoFolhaId) : "");
    campos.limparTodos(); setModalOpen(true);
    setTimeout(() => {
      if (editorRef.current) editorRef.current.innerHTML = htmlSeguroTrecho(t.conteudo);
    }, 50);
  };

  const closeModal = () => { setModalOpen(false); setEditing(null); };

  const insertVariable = (variable: string) => {
    if (!editorRef.current) return;
    editorRef.current.focus();
    document.execCommand("insertText", false, variable);
  };

  const execFormat = (cmd: string) => {
    if (!editorRef.current) return;
    editorRef.current.focus();
    document.execCommand(cmd, false);
  };

  const handleSave = async () => {
    if (!titulo.trim()) { campos.marcar("titulo", "Informe o título do documento."); return; }
    const conteudo = editorRef.current?.innerHTML ?? "";
    const payload = {
      titulo,
      conteudo,
      configuracaoFolhaId: configuracaoFolhaId ? Number(configuracaoFolhaId) : null,
    };
    setSaving(true);
    try {
      if (editing) {
        await api.put(`/v1/administrativo/documentos/templates/${editing.id}`, payload);
        showToast("success", "Template atualizado");
      } else {
        await api.post("/v1/administrativo/documentos/templates", payload);
        showToast("success", "Template criado");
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
      message: "Deseja excluir este template?",
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.delete(`/v1/administrativo/documentos/templates/${id}`);
            setItems((prev) => prev.filter((i) => i.id !== id));
            showToast("success", "Template excluído");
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
          <h1 className="text-xl font-semibold text-gray-800 dark:text-white">Editor de Documentos</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{total} registro{total !== 1 ? "s" : ""} encontrado{total !== 1 ? "s" : ""}</p>
        </div>
        {pode.canCreate && <button onClick={openNew} className={btnPrimaryCls}><Plus size={16} /> Novo</button>}
      </div>

      {/* Search */}
      <div className="relative w-full">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input
          className={`${inputCls} pl-9 pr-8`}
          placeholder="Buscar por título..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {search && (
          <button aria-label="Limpar" onClick={() => setSearch("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
            <X size={13} />
          </button>
        )}
      </div>

      {/* Table */}
      <div className={tableCardCls}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 dark:bg-gray-700">
              <tr>
                <ThOrdenavel ordem={ordem} campo="titulo" className={thCls}>Título do Documento</ThOrdenavel>
                <th className={thIdCls}>Id</th>
                <th className={thAcoesCls}>Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {loading ? (
                <EsqueletoTabela comoLinhas colunas={3} />
              ) : erroCarga ? (
                <ErroCarregamento comoLinha colunas={3} aoTentarDeNovo={() => loadData()} />
              ) : paginatedItems.length === 0 ? (
                <ListaVazia comoLinha colunas={3} titulo="Nenhum template cadastrado" acao={{ rotulo: "Cadastrar template", aoClicar: openNew }} filtro={search.trim() ? { termo: search, aoLimpar: () => setSearch("") } : undefined} />
              ) : (
                paginatedItems.map((item) => (
                  <tr key={item.id} className={trRowCls}>
                    <td className={tdCls}>{item.titulo}</td>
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
        open={dialog.open}
        title={dialog.title}
        message={dialog.message}
        confirmLabel={dialog.confirmLabel}
        variant={dialog.variant}
        onConfirm={dialog.onConfirm}
        onCancel={closeDialog}
      />

      {/* Modal — full width editor */}
      {modalOpen && (
        <Janela aoFechar={closeModal} className={modalOverlayCls}>
          <div className="bg-white dark:bg-gray-800 rounded-2xl w-[98vw] max-w-[1400px] shadow-xl flex flex-col max-h-[96vh]">
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>{editing ? "Editar Documento" : "Editor de Documentos"}</h2>
              <button aria-label="Fechar" onClick={closeModal} className={iconBtnCls}><X size={18} /></button>
            </div>

            <div className="p-6 space-y-4 overflow-y-auto flex-1">
              {/* Título + variáveis + configuração de folha em linha */}
              <div className="flex flex-wrap items-end gap-3">
                <div className="flex-1 min-w-[200px]">
                  <label htmlFor="editor-documentos-titulo-do-documento" className={labelCls}>Título do documento <span className="text-red-500">*</span></label>
                  <input id="editor-documentos-titulo-do-documento" {...campos.props("titulo")} className={campos.cls("titulo", inputCls)} value={titulo} onChange={(e) => setTitulo(e.target.value)} />
                  <MensagemCampo campos={campos} nome="titulo" />
                </div>
                <div className="min-w-[200px]">
                  <label htmlFor="editor-documentos-configuracao-da-folha" className={labelCls}>Configuração da folha</label>
                  <select id="editor-documentos-configuracao-da-folha"
                    className={`${inputCls} cursor-pointer`}
                    value={configuracaoFolhaId}
                    onChange={(e) => setConfiguracaoFolhaId(e.target.value)}
                  >
                    <option value="">-- Selecione --</option>
                    {folhas.map((f) => (
                      <option key={f.id} value={String(f.id)}>{f.nome}</option>
                    ))}
                  </select>
                </div>
                {VARIAVEIS_GRUPOS.map((grupo) => (
                  <div key={grupo.label} className="min-w-[160px]">
                    <label className={labelCls}>{grupo.label}</label>
                    <select
                      className={`${inputCls} cursor-pointer`}
                      value=""
                      onChange={(e) => {
                        if (e.target.value) insertVariable(e.target.value);
                        e.target.value = '';
                      }}
                    >
                      <option value="">-- Selecione --</option>
                      {grupo.vars.map((item) =>
                        item.separator ? (
                          <option key={item.label} value="" disabled>{item.label}</option>
                        ) : (
                          <option key={item.value} value={item.value}>{item.label}</option>
                        )
                      )}
                    </select>
                  </div>
                ))}
              </div>

              {/* Editor estilo Word */}
              <div className="border border-gray-300 dark:border-gray-600 rounded-xl overflow-hidden shadow-md">
                {/* Barra de ferramentas */}
                <div className="flex flex-wrap items-center gap-0.5 px-3 py-2 bg-gray-100 dark:bg-gray-700/80 border-b border-gray-300 dark:border-gray-600">
                  {/* Desfazer / Refazer */}
                  <button type="button" onMouseDown={(e) => { e.preventDefault(); execFormat("undo"); }} className={iconBtnCls} title="Desfazer"><Undo2 size={14} /></button>
                  <button type="button" onMouseDown={(e) => { e.preventDefault(); execFormat("redo"); }} className={iconBtnCls} title="Refazer"><Redo2 size={14} /></button>
                  <div className="w-px h-4 bg-gray-200 dark:bg-gray-600 mx-1" />

                  {/* Formatação de bloco */}
                  <select
                    className="text-xs border border-gray-200 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 px-2 py-1 focus:outline-none cursor-pointer h-7"
                    onChange={(e) => {
                      if (!editorRef.current) return;
                      editorRef.current.focus();
                      document.execCommand("formatBlock", false, e.target.value);
                    }}
                    defaultValue="p"
                  >
                    <option value="p">Parágrafo</option>
                    <option value="h1">Título 1</option>
                    <option value="h2">Título 2</option>
                    <option value="h3">Título 3</option>
                    <option value="h4">Título 4</option>
                    <option value="blockquote">Citação</option>
                  </select>

                  {/* Fonte */}
                  <select
                    className="text-xs border border-gray-200 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 px-2 py-1 focus:outline-none cursor-pointer h-7 ml-1"
                    defaultValue="Arial"
                    onChange={(e) => {
                      if (!editorRef.current) return;
                      editorRef.current.focus();
                      document.execCommand("fontName", false, e.target.value);
                    }}
                  >
                    <option value="Arial">Arial</option>
                    <option value="Times New Roman">Times New Roman</option>
                    <option value="Courier New">Courier New</option>
                    <option value="Georgia">Georgia</option>
                    <option value="Verdana">Verdana</option>
                  </select>

                  {/* Tamanho da fonte */}
                  <select
                    className="text-xs border border-gray-200 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 px-2 py-1 focus:outline-none cursor-pointer h-7 ml-1 w-16"
                    defaultValue="3"
                    onChange={(e) => {
                      if (!editorRef.current) return;
                      editorRef.current.focus();
                      document.execCommand("fontSize", false, e.target.value);
                    }}
                  >
                    <option value="1">8pt</option>
                    <option value="2">10pt</option>
                    <option value="3">12pt</option>
                    <option value="4">14pt</option>
                    <option value="5">18pt</option>
                    <option value="6">24pt</option>
                    <option value="7">36pt</option>
                  </select>

                  <div className="w-px h-4 bg-gray-200 dark:bg-gray-600 mx-1" />

                  {/* Estilo de texto */}
                  <button type="button" onMouseDown={(e) => { e.preventDefault(); execFormat("bold"); }} className={iconBtnCls} title="Negrito"><Bold size={14} /></button>
                  <button type="button" onMouseDown={(e) => { e.preventDefault(); execFormat("italic"); }} className={iconBtnCls} title="Itálico"><Italic size={14} /></button>
                  <button type="button" onMouseDown={(e) => { e.preventDefault(); execFormat("underline"); }} className={iconBtnCls} title="Sublinhado"><Underline size={14} /></button>
                  <button type="button" onMouseDown={(e) => { e.preventDefault(); execFormat("strikeThrough"); }} className={iconBtnCls} title="Tachado"><Strikethrough size={14} /></button>

                  <div className="w-px h-4 bg-gray-200 dark:bg-gray-600 mx-1" />

                  {/* Alinhamento */}
                  <button type="button" onMouseDown={(e) => { e.preventDefault(); execFormat("justifyLeft"); }} className={iconBtnCls} title="Alinhar à esquerda"><AlignLeft size={14} /></button>
                  <button type="button" onMouseDown={(e) => { e.preventDefault(); execFormat("justifyCenter"); }} className={iconBtnCls} title="Centralizar"><AlignCenter size={14} /></button>
                  <button type="button" onMouseDown={(e) => { e.preventDefault(); execFormat("justifyRight"); }} className={iconBtnCls} title="Alinhar à direita"><AlignRight size={14} /></button>
                  <button type="button" onMouseDown={(e) => { e.preventDefault(); execFormat("justifyFull"); }} className={iconBtnCls} title="Justificar"><AlignJustify size={14} /></button>

                  <div className="w-px h-4 bg-gray-200 dark:bg-gray-600 mx-1" />

                  {/* Listas */}
                  <button type="button" onMouseDown={(e) => { e.preventDefault(); execFormat("insertUnorderedList"); }} className={iconBtnCls} title="Lista com marcadores"><List size={14} /></button>
                  <button type="button" onMouseDown={(e) => { e.preventDefault(); execFormat("insertOrderedList"); }} className={iconBtnCls} title="Lista numerada"><ListOrdered size={14} /></button>

                  <div className="w-px h-4 bg-gray-200 dark:bg-gray-600 mx-1" />

                  {/* Imagem */}
                  <button
                    type="button"
                    className={iconBtnCls}
                    title="Inserir imagem"
                    onClick={() => imageInputRef.current?.click()}
                  >
                    <ImageIcon size={14} />
                  </button>
                  <input
                    ref={imageInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleInsertImage}
                  />

                  {/* Link */}
                  <button
                    type="button"
                    className={iconBtnCls}
                    title="Inserir link"
                    onMouseDown={(e) => { e.preventDefault(); handleInsertLink(); }}
                  >
                    <Link2 size={14} />
                  </button>

                  <div className="w-px h-4 bg-gray-200 dark:bg-gray-600 mx-1" />

                  {/* Cor do texto */}
                  <label className="relative flex items-center gap-1 cursor-pointer" title="Cor do texto">
                    <span className="text-xs text-gray-600 dark:text-gray-400 font-bold" style={{ fontFamily: 'serif' }}>A</span>
                    <input
                      type="color"
                      className="absolute opacity-0 w-0 h-0"
                      onChange={(e) => {
                        if (!editorRef.current) return;
                        editorRef.current.focus();
                        document.execCommand("foreColor", false, e.target.value);
                      }}
                    />
                    <ChevronDown size={10} className="text-gray-400" />
                  </label>
                </div>

                {/* Área de edição — simulando folha A4 */}
                <div className="bg-gray-300 dark:bg-gray-900 p-6 min-h-[55vh]">
                  <div
                    ref={editorRef}
                    contentEditable
                    suppressContentEditableWarning
                    className="bg-white dark:bg-gray-800 shadow-lg border border-gray-200 dark:border-gray-600 w-full min-h-[50vh] p-10 text-sm text-gray-800 dark:text-gray-200 focus:outline-none"
                    style={{
                      fontFamily: "Arial, sans-serif",
                      lineHeight: "1.6",
                    }}
                  />
                </div>
              </div>
            </div>


            <div className={modalFooterCls}>
              <button onClick={closeModal} className={btnSecondaryCls}>Cancelar</button>
              {(editing ? pode.canEdit : pode.canCreate) && <button onClick={handleSave} disabled={saving} className={btnPrimaryCls}>
                {saving && <Loader2 size={14} className="animate-spin" />} Gravar
              </button>}
            </div>
          </div>
        </Janela>
      )}
    </div>
  );
}
