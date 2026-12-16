import { useEffect, useMemo, useRef, useState } from "react";
import { Search, X, Pencil, Trash2, Mail, MessageCircle, Plus, Eraser } from "lucide-react";
import {
  inputCls,
  labelCls,
  selectCls,
  textareaCls,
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
  searchInputCls,
} from "../../../styles/form";
import { api, getErrorMessage } from "../../../services/api";
import { useToast } from "../../../hooks/useToast";
import { useConfirmDialog } from "../../../hooks/useConfirmDialog";
import { usePagination } from "../../../hooks/usePagination";
import { Toast } from "../../../components/common/Toast";
import { ConfirmDialog } from "../../../components/common/ConfirmDialog";
import { Pagination } from "../../../components/common/Pagination";
import { IdBadge } from "../../../components/common/IdBadge";
import { ListaVazia } from "../../../components/ui/ListaVazia";
import { useOrdenacao } from "../../../hooks/useOrdenacao";
import { ThOrdenavel } from "../../../components/ui/ThOrdenavel";
import { useEstadoNaUrl } from "../../../hooks/useEstadoNaUrl";
import { usePermission } from "../../../hooks/usePermission";

interface TextoNotificacao {
  id: number;
  titulo: string;
  ordemDisparo: number | null;
  numeroRepeticoes: number | null;
  emailRemetenteNome: string | null;
  emailRemetenteConta: string | null;
  emailAssunto: string | null;
  emailMensagem: string | null;
  whatsappMensagem: string | null;
}

interface FormState {
  titulo: string;
  ordemDisparo: string;
  numeroRepeticoes: string;
  emailRemetenteNome: string;
  emailRemetenteConta: string;
  emailAssunto: string;
  emailMensagem: string;
  whatsappMensagem: string;
}

const EMPTY_FORM: FormState = {
  titulo: "",
  ordemDisparo: "",
  numeroRepeticoes: "",
  emailRemetenteNome: "",
  emailRemetenteConta: "",
  emailAssunto: "",
  emailMensagem: "",
  whatsappMensagem: "",
};

const CAMPOS_DEVEDOR_OPCOES = [
  { value: "{{nome_devedor}}", label: "Nome" },
  { value: "{{cpf_cnpj_devedor}}", label: "CPF/CNPJ" },
  { value: "{{email_devedor}}", label: "Email" },
  { value: "{{telefone_devedor}}", label: "Telefone" },
  { value: "{{celular_devedor}}", label: "Celular" },
  { value: "{{endereco_devedor}}", label: "Endereço" },
];

const CAMPOS_COBRANCA_OPCOES = [
  { value: "{{unidade}}", label: "Unidade" },
  { value: "{{valor_total}}", label: "Valor Total" },
  { value: "{{dias_atraso}}", label: "Dias em Atraso" },
  { value: "{{data_vencimento}}", label: "Data de Vencimento" },
  { value: "{{situacao}}", label: "Situação" },
  { value: "{{tipo_cobranca}}", label: "Tipo de Cobrança" },
];

export default function TextosNotificacaoPage() {
  const pode = usePermission("cobranca-textos");
  const { toast, showToast } = useToast();
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();

  const [textos, setTextos] = useState<TextoNotificacao[]>([]);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");

  const emailMensagemRef = useRef<HTMLTextAreaElement>(null);
  const whatsappMensagemRef = useRef<HTMLTextAreaElement>(null);

  const setField = (field: keyof FormState, value: string) => setForm((f) => ({ ...f, [field]: value }));

  const load = () => {
    setLoading(true);
    api
      .get("/v1/gestao-cobranca/textos-notificacao")
      .then((res) => setTextos(res.data?.data ?? res.data ?? []))
      .catch((err) => showToast("error", getErrorMessage(err)))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const textosFiltrados = useMemo(() => {
    if (!busca.trim()) return textos;
    const q = busca.toLowerCase();
    return textos.filter((t) => t.titulo.toLowerCase().includes(q));
  }, [textos, busca]);

  const ordenacao = useOrdenacao(textosFiltrados);
  const { page, setPage, totalPages, paginatedItems } = usePagination(ordenacao.itens, 10, { naUrl: true });

  const inserirToken = (
    ref: React.RefObject<HTMLTextAreaElement | null>,
    field: "emailMensagem" | "whatsappMensagem",
    token: string,
  ) => {
    const el = ref.current;
    const atual = form[field];
    if (!el) {
      setField(field, atual + token);
      return;
    }
    const start = el.selectionStart ?? atual.length;
    const end = el.selectionEnd ?? atual.length;
    const novo = atual.slice(0, start) + token + atual.slice(end);
    setField(field, novo);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + token.length, start + token.length);
    });
  };

  const apagarCampos = () => {
    setForm(EMPTY_FORM);
    setEditingId(null);
  };

  const editarTexto = (t: TextoNotificacao) => {
    setEditingId(t.id);
    setForm({
      titulo: t.titulo,
      ordemDisparo: t.ordemDisparo != null ? String(t.ordemDisparo) : "",
      numeroRepeticoes: t.numeroRepeticoes != null ? String(t.numeroRepeticoes) : "",
      emailRemetenteNome: t.emailRemetenteNome ?? "",
      emailRemetenteConta: t.emailRemetenteConta ?? "",
      emailAssunto: t.emailAssunto ?? "",
      emailMensagem: t.emailMensagem ?? "",
      whatsappMensagem: t.whatsappMensagem ?? "",
    });
  };

  const salvar = (modo: "incluir" | "atualizar") => {
    if (!form.titulo.trim()) {
      showToast("error", "Informe o Título da configuração");
      return;
    }
    const payload = {
      titulo: form.titulo.trim(),
      ordemDisparo: form.ordemDisparo === "" ? null : Number(form.ordemDisparo),
      numeroRepeticoes: form.numeroRepeticoes === "" ? null : Number(form.numeroRepeticoes),
      emailRemetenteNome: form.emailRemetenteNome || null,
      emailRemetenteConta: form.emailRemetenteConta || null,
      emailAssunto: form.emailAssunto || null,
      emailMensagem: form.emailMensagem || null,
      whatsappMensagem: form.whatsappMensagem || null,
    };
    setSaving(true);
    const req =
      modo === "atualizar" && editingId
        ? api.put(`/v1/gestao-cobranca/textos-notificacao/${editingId}`, payload)
        : api.post("/v1/gestao-cobranca/textos-notificacao", payload);
    req
      .then(() => {
        showToast("success", modo === "atualizar" ? "Configuração atualizada" : "Configuração incluída");
        apagarCampos();
        load();
      })
      .catch((err) => showToast("error", getErrorMessage(err)))
      .finally(() => setSaving(false));
  };

  const excluirTexto = (t: TextoNotificacao) => {
    askConfirm({
      title: "Excluir configuração",
      message: `Deseja excluir a configuração "${t.titulo}"?`,
      confirmLabel: "Excluir",
      variant: "danger",
      onConfirm: () => {
        api
          .delete(`/v1/gestao-cobranca/textos-notificacao/${t.id}`)
          .then(() => {
            showToast("success", "Configuração excluída");
            if (editingId === t.id) apagarCampos();
            load();
          })
          .catch((err) => showToast("error", getErrorMessage(err)))
          .finally(() => closeDialog());
      },
    });
  };

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <ConfirmDialog open={dialog.open} title={dialog.title} message={dialog.message} confirmLabel={dialog.confirmLabel} variant={dialog.variant} onConfirm={dialog.onConfirm} onCancel={closeDialog} />

      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-gray-800 dark:text-white">Textos para Notificações</h1>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-4 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-wrap gap-4 flex-1">
            <div className="w-64">
              <label htmlFor="textos-notificacao-titulo-da-configuracao" className={labelCls}>Título da configuração</label>
              <input id="textos-notificacao-titulo-da-configuracao" type="text" className={inputCls} value={form.titulo} onChange={(e) => setField("titulo", e.target.value)} />
            </div>
            <div>
              <label htmlFor="textos-notificacao-ordem-de-disparo" className={`${labelCls} whitespace-nowrap`}>Ordem de disparo</label>
              <input id="textos-notificacao-ordem-de-disparo"
                type="text"
                inputMode="numeric"
                className={inputCls}
                style={{ width: 80 }}
                value={form.ordemDisparo}
                onChange={(e) => setField("ordemDisparo", e.target.value.replace(/\D/g, ""))}
              />
            </div>
            <div>
              <label htmlFor="textos-notificacao-n-de-repeticoes" className={`${labelCls} whitespace-nowrap`}>N° de repetições</label>
              <input id="textos-notificacao-n-de-repeticoes"
                type="text"
                inputMode="numeric"
                className={inputCls}
                style={{ width: 80 }}
                value={form.numeroRepeticoes}
                onChange={(e) => setField("numeroRepeticoes", e.target.value.replace(/\D/g, ""))}
              />
              <span className="ml-2 text-2xs text-gray-400">X = Indefinido.</span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button className={btnSecondaryCls} onClick={apagarCampos}>
              <Eraser size={15} /> Apagar Campos
            </button>
            {(editingId ? pode.canEdit : pode.canCreate) && <button className={btnPrimaryCls} onClick={() => salvar(editingId ? "atualizar" : "incluir")} disabled={saving}>
              {editingId ? <><Pencil size={15} /> Salvar Alteração</> : <><Plus size={16} /> Novo</>}
            </button>}
          </div>
        </div>

        {/* Configuração para eMail */}
        <div className="pt-2 border-t border-gray-100 dark:border-gray-700">
          <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-200 flex items-center gap-2 mb-3">
            <Mail size={15} className="text-brand-600" /> Configuração para eMail
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-3">
            <div>
              <label htmlFor="textos-notificacao-campos-do-devedor" className={labelCls}>Campos do devedor</label>
              <select id="textos-notificacao-campos-do-devedor"
                className={selectCls}
                value=""
                onChange={(e) => { if (e.target.value) inserirToken(emailMensagemRef, "emailMensagem", e.target.value); }}
              >
                <option value="">-- Selecione --</option>
                {CAMPOS_DEVEDOR_OPCOES.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="textos-notificacao-campos-da-cobranca" className={labelCls}>Campos da cobrança</label>
              <select id="textos-notificacao-campos-da-cobranca"
                className={selectCls}
                value=""
                onChange={(e) => { if (e.target.value) inserirToken(emailMensagemRef, "emailMensagem", e.target.value); }}
              >
                <option value="">-- Selecione --</option>
                {CAMPOS_COBRANCA_OPCOES.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="textos-notificacao-nome-do-remetente" className={labelCls}>Nome do remetente</label>
              <input id="textos-notificacao-nome-do-remetente" type="text" className={inputCls} value={form.emailRemetenteNome} onChange={(e) => setField("emailRemetenteNome", e.target.value)} />
            </div>
            <div>
              <label htmlFor="textos-notificacao-conta-do-remetente" className={labelCls}>Conta do remetente</label>
              <input id="textos-notificacao-conta-do-remetente" type="text" className={inputCls} value={form.emailRemetenteConta} onChange={(e) => setField("emailRemetenteConta", e.target.value)} />
            </div>
            <div>
              <label htmlFor="textos-notificacao-assunto-do-email" className={labelCls}>Assunto do eMail</label>
              <input id="textos-notificacao-assunto-do-email" type="text" className={inputCls} value={form.emailAssunto} onChange={(e) => setField("emailAssunto", e.target.value)} />
            </div>
          </div>
          <div>
            <label htmlFor="textos-notificacao-texto-para-a-mensagem" className={labelCls}>Texto para a mensagem</label>
            <textarea id="textos-notificacao-texto-para-a-mensagem"
              ref={emailMensagemRef}
              className={textareaCls}
              value={form.emailMensagem}
              onChange={(e) => setField("emailMensagem", e.target.value)}
            />
          </div>
        </div>

        {/* Configuração para WhatsApp */}
        <div className="pt-2 border-t border-gray-100 dark:border-gray-700">
          <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-200 flex items-center gap-2 mb-3">
            <MessageCircle size={15} className="text-brand-600" /> Configuração para Whatsapp
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-3">
            <div>
              <label htmlFor="textos-notificacao-campos-do-devedor-2" className={labelCls}>Campos do devedor</label>
              <select id="textos-notificacao-campos-do-devedor-2"
                className={selectCls}
                value=""
                onChange={(e) => { if (e.target.value) inserirToken(whatsappMensagemRef, "whatsappMensagem", e.target.value); }}
              >
                <option value="">-- Selecione --</option>
                {CAMPOS_DEVEDOR_OPCOES.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="textos-notificacao-campos-da-cobranca-2" className={labelCls}>Campos da cobrança</label>
              <select id="textos-notificacao-campos-da-cobranca-2"
                className={selectCls}
                value=""
                onChange={(e) => { if (e.target.value) inserirToken(whatsappMensagemRef, "whatsappMensagem", e.target.value); }}
              >
                <option value="">-- Selecione --</option>
                {CAMPOS_COBRANCA_OPCOES.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="textos-notificacao-texto-para-a-mensagem-2" className={labelCls}>Texto para a mensagem</label>
            <textarea id="textos-notificacao-texto-para-a-mensagem-2"
              ref={whatsappMensagemRef}
              className={textareaCls}
              value={form.whatsappMensagem}
              onChange={(e) => setField("whatsappMensagem", e.target.value)}
            />
          </div>
        </div>
      </div>

      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input
          type="text"
          placeholder="Pesquisar por título..."
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          className={searchInputCls}
        />
        {busca && (
          <button aria-label="Limpar" onClick={() => setBusca("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
            <X size={13} />
          </button>
        )}
      </div>

      <div className={tableCardCls}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr>
                <ThOrdenavel ordem={ordenacao} campo="titulo" className={thCls}>Título</ThOrdenavel>
                <ThOrdenavel ordem={ordenacao} campo="ordemDisparo" className={thCls}>Ordem</ThOrdenavel>
                <ThOrdenavel ordem={ordenacao} campo="numeroRepeticoes" className={thCls}>Repetições</ThOrdenavel>
                <th className={thIdCls}>Id</th>
                <th className={thAcoesCls}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="text-center py-8 text-gray-400">Carregando...</td>
                </tr>
              ) : paginatedItems.length === 0 ? (
                <ListaVazia comoLinha colunas={5} titulo="Nenhum texto cadastrado" filtro={busca.trim() ? { termo: busca, aoLimpar: () => setBusca("") } : undefined} />
              ) : (
                paginatedItems.map((t) => (
                  <tr key={t.id} className={trRowCls}>
                    <td className={tdCls}>{t.titulo}</td>
                    <td className={tdCls}>{t.ordemDisparo ?? "—"}</td>
                    <td className={tdCls}>{t.numeroRepeticoes ?? "X (Indefinido)"}</td>
                    <td className={tdIdCls}><IdBadge id={t.id} /></td>
                    <td className={tdAcoesCls}>
                      <div className="flex items-center gap-1">
                        <button className={iconBtnCls} title="Editar" onClick={() => editarTexto(t)}>
                          <Pencil className="w-4 h-4" />
                        </button>
                        {pode.canDelete && <button className={iconBtnCls} title="Excluir" onClick={() => excluirTexto(t)}>
                          <Trash2 className="w-4 h-4" />
                        </button>}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <Pagination page={page} totalPages={totalPages} total={textosFiltrados.length} pageSize={10} onPageChange={setPage} />
      </div>
    </div>
  );
}
