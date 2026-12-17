/*
 * MensagensPadraoPage — Administrativo > CRM > Mensagens Padrão (módulo exclusivo).
 * Textos prontos para o envio por WhatsApp e e-mail no CRM, com assinatura.
 * Rota: /administrativo/crm/mensagens.
 */
import { useCallback, useEffect, useState } from "react";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import {
  iconBtnCls,
  inputCls,
  labelCls,
  modalBoxCls,
  modalFooterCls,
  modalHeaderCls,
  modalOverlayCls,
  modalTitleCls,
  tableCardCls,
  tdAcoesCls,
  tdCls,
  textareaCls,
  thAcoesCls,
  thCls,
  trRowCls,
} from "../../../styles/form";
import { api, getErrorMessage } from "../../../services/api";
import { useToast } from "../../../hooks/useToast";
import { useConfirmDialog } from "../../../hooks/useConfirmDialog";
import { usePermission } from "../../../hooks/usePermission";
import { Toast } from "../../../components/common/Toast";
import { ConfirmDialog } from "../../../components/common/ConfirmDialog";
import { Botao } from "../../../components/ui/Botao";
import { Janela } from "../../../components/ui/Janela";
import { EsqueletoTabela } from "../../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../../components/ui/ErroCarregamento";
import { ListaVazia } from "../../../components/ui/ListaVazia";
import { cn } from "../../../utils";
import { CAMPOS_MENSAGEM, corpo, type Mensagem } from "./comum";

type Form = { titulo: string; texto: string; assinatura: string };

export default function MensagensPadraoPage() {
  const pode = usePermission("crm-mensagens");
  const { toast, showToast } = useToast();
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();
  const [lista, setLista] = useState<Mensagem[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erroCarga, setErroCarga] = useState(false);
  const [editando, setEditando] = useState<Mensagem | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [gravando, setGravando] = useState(false);
  const [erro, setErro] = useState("");

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErroCarga(false);
    try {
      setLista(corpo<Mensagem[]>(await api.get("/v1/crm/mensagens")) ?? []);
    } catch {
      setErroCarga(true);
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => { void carregar(); }, [carregar]);

  const abrir = (m: Mensagem | null) => {
    setEditando(m);
    setErro("");
    setForm({ titulo: m?.titulo ?? "", texto: m?.texto ?? "", assinatura: m?.assinatura ?? "" });
  };

  const gravar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setGravando(true);
    setErro("");
    try {
      if (editando) await api.put(`/v1/crm/mensagens/${editando.id}`, form);
      else await api.post("/v1/crm/mensagens", form);
      showToast("success", editando ? "Mensagem alterada." : "Mensagem cadastrada.");
      setForm(null);
      void carregar();
    } catch (err) {
      setErro(getErrorMessage(err));
    } finally {
      setGravando(false);
    }
  };

  const excluir = (m: Mensagem) =>
    askConfirm({
      title: "Excluir mensagem",
      message: `Excluir a mensagem "${m.titulo}"?`,
      confirmLabel: "Excluir",
      variant: "danger",
      onConfirm: async () => {
        try {
          await api.delete(`/v1/crm/mensagens/${m.id}`);
          showToast("success", "Mensagem excluída.");
          void carregar();
        } catch (err) {
          showToast("error", getErrorMessage(err));
        } finally {
          closeDialog();
        }
      },
    });

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <ConfirmDialog open={dialog.open} title={dialog.title} message={dialog.message} confirmLabel={dialog.confirmLabel} variant={dialog.variant} onConfirm={dialog.onConfirm} onCancel={closeDialog} />

      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-gray-800 dark:text-white">Mensagens Padrão</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            Textos prontos para enviar aos leads por WhatsApp ou e-mail, em Leads e CRM.
          </p>
        </div>
        {pode.canCreate && <Botao icone={<Plus size={16} />} onClick={() => abrir(null)}>Nova mensagem</Botao>}
      </div>

      <div className={tableCardCls}>
        <table className="w-full text-sm">
          <thead className="border-b border-gray-200 dark:border-white/10">
            <tr>
              <th className={thCls}>Título</th>
              <th className={thCls}>Texto</th>
              <th className={thAcoesCls}><span className="sr-only">Ações</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
            {carregando ? (
              <EsqueletoTabela comoLinhas colunas={3} />
            ) : erroCarga ? (
              <ErroCarregamento comoLinha colunas={3} oQue="as mensagens" aoTentarDeNovo={carregar} />
            ) : lista.length === 0 ? (
              <ListaVazia
                comoLinha
                colunas={3}
                titulo="Nenhuma mensagem padrão"
                descricao="Cadastre os textos que a equipe mais usa com os leads."
                acao={pode.canCreate ? { rotulo: "Nova mensagem", aoClicar: () => abrir(null) } : undefined}
              />
            ) : (
              lista.map((m) => (
                <tr key={m.id} className={trRowCls}>
                  <td className={cn(tdCls, "font-medium whitespace-nowrap")}>{m.titulo}</td>
                  <td className={cn(tdCls, "max-w-xl truncate text-gray-600 dark:text-gray-300")}>{m.texto}</td>
                  <td className={tdAcoesCls}>
                    <div className="flex justify-end gap-1">
                      {pode.canEdit && <button type="button" onClick={() => abrir(m)} className={iconBtnCls} title="Alterar" aria-label={`Alterar ${m.titulo}`}><Pencil size={15} /></button>}
                      {pode.canDelete && <button type="button" onClick={() => excluir(m)} className={iconBtnCls} title="Excluir" aria-label={`Excluir ${m.titulo}`}><Trash2 size={15} /></button>}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {form && (
        <Janela aoFechar={() => setForm(null)} className={modalOverlayCls}>
          <form onSubmit={gravar} className={cn(modalBoxCls, "max-w-2xl")}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>{editando ? "Alterar mensagem" : "Nova mensagem"}</h2>
              <button type="button" aria-label="Fechar" onClick={() => setForm(null)} className={iconBtnCls}><X size={18} /></button>
            </div>
            <div className="px-6 py-4 space-y-4">
              <div>
                <label htmlFor="msg-titulo" className={`${labelCls} block mb-1`}>Título *</label>
                <input id="msg-titulo" required maxLength={100} value={form.titulo} onChange={(e) => setForm({ ...form, titulo: e.target.value })} className={inputCls} />
              </div>
              <div>
                <label htmlFor="msg-texto" className={`${labelCls} block mb-1`}>Texto *</label>
                <textarea id="msg-texto" required rows={7} maxLength={5000} value={form.texto} onChange={(e) => setForm({ ...form, texto: e.target.value })} className={textareaCls} />
                <p className="text-2xs text-gray-500 mt-1">Campos trocados no envio: {CAMPOS_MENSAGEM.join(", ")}.</p>
              </div>
              <div>
                <label htmlFor="msg-assinatura" className={`${labelCls} block mb-1`}>Assinatura</label>
                <textarea id="msg-assinatura" rows={3} maxLength={2000} value={form.assinatura} onChange={(e) => setForm({ ...form, assinatura: e.target.value })} className={textareaCls} placeholder={"Ex.: Dra. Ana Souza\nOAB/RS 12.345"} />
              </div>
              {erro && <p role="alert" className="text-sm text-red-600">{erro}</p>}
            </div>
            <div className={modalFooterCls}>
              <Botao variante="secundario" onClick={() => setForm(null)}>Cancelar</Botao>
              <Botao type="submit" carregando={gravando}>Gravar</Botao>
            </div>
          </form>
        </Janela>
      )}
    </div>
  );
}
