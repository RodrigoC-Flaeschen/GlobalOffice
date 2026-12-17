/*
 * Envio de mensagem do CRM por WhatsApp ou e-mail, para um lead ou para todos os
 * leads de uma coluna do funil. A mensagem padrão preenche o texto e a assinatura;
 * {nome}, {primeiro_nome} e {responsavel} são trocados pelo servidor em cada envio.
 */
import { useEffect, useState } from "react";
import { X } from "lucide-react";
import {
  checkLabelCls,
  iconBtnCls,
  inputCls,
  labelCls,
  modalBoxCls,
  modalFooterCls,
  modalHeaderCls,
  modalOverlayCls,
  modalTitleCls,
  radioCls,
  selectCls,
  textareaCls,
} from "../../../styles/form";
import { api, getErrorMessage } from "../../../services/api";
import { Botao } from "../../../components/ui/Botao";
import { Janela } from "../../../components/ui/Janela";
import { cn } from "../../../utils";
import { CAMPOS_MENSAGEM, corpo, type Mensagem } from "./comum";

export interface AlvoEnvio {
  canal: "whatsapp" | "email";
  /** Um lead... */
  lead?: { id: number; nome: string };
  /** ...ou a coluna inteira. */
  estagio?: { id: number; nome: string; leads: number };
}

interface Resultado { enviados: { id: number; nome: string }[]; falhas: { id: number; nome: string; motivo: string }[] }

export function EnviarJanela({ alvo, aoFechar, aoEnviado }: { alvo: AlvoEnvio; aoFechar: () => void; aoEnviado: () => void }) {
  const [canal, setCanal] = useState(alvo.canal);
  const [mensagens, setMensagens] = useState<Mensagem[]>([]);
  const [mensagemId, setMensagemId] = useState("");
  const [assunto, setAssunto] = useState("");
  const [texto, setTexto] = useState("");
  const [assinatura, setAssinatura] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  const [resultado, setResultado] = useState<Resultado | null>(null);

  useEffect(() => {
    api.get("/v1/crm/mensagens").then((r) => setMensagens(corpo<Mensagem[]>(r) ?? [])).catch(() => setMensagens([]));
  }, []);

  const escolherMensagem = (id: string) => {
    setMensagemId(id);
    const m = mensagens.find((x) => String(x.id) === id);
    if (m) {
      setTexto(m.texto);
      setAssinatura(m.assinatura ?? "");
      if (!assunto) setAssunto(m.titulo);
    }
  };

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnviando(true);
    setErro("");
    try {
      const r = corpo<Resultado>(
        await api.post("/v1/crm/enviar", {
          canal,
          ...(alvo.lead ? { leadIds: [alvo.lead.id] } : { estagioId: alvo.estagio!.id }),
          assunto: canal === "email" ? assunto : undefined,
          texto,
          assinatura: assinatura || undefined,
        }),
      );
      setResultado(r);
      if (r.enviados.length) aoEnviado();
    } catch (err) {
      setErro(getErrorMessage(err));
    } finally {
      setEnviando(false);
    }
  };

  const para = alvo.lead
    ? alvo.lead.nome
    : `todos os leads da coluna "${alvo.estagio!.nome}" (${alvo.estagio!.leads})`;

  return (
    <Janela aoFechar={aoFechar} className={modalOverlayCls}>
      <form onSubmit={enviar} className={cn(modalBoxCls, "max-w-2xl")}>
        <div className={modalHeaderCls}>
          <h2 className={modalTitleCls}>Enviar mensagem</h2>
          <button type="button" aria-label="Fechar" onClick={aoFechar} className={iconBtnCls}><X size={18} /></button>
        </div>
        <div className="px-6 py-4 space-y-4">
          <p className="text-sm text-gray-600 dark:text-gray-300">Para: <strong>{para}</strong></p>

          {resultado ? (
            <div role="status" className="space-y-2 text-sm">
              <p className="rounded-lg bg-green-50 dark:bg-green-900/30 px-3 py-2 text-green-800 dark:text-green-200">
                {resultado.enviados.length === 1 ? "1 mensagem enviada" : `${resultado.enviados.length} mensagens enviadas`}
                {resultado.enviados.length > 0 && " e registradas no histórico de contatos"}.
              </p>
              {resultado.falhas.length > 0 && (
                <div className="rounded-lg bg-amber-50 dark:bg-amber-900/30 px-3 py-2 text-amber-800 dark:text-amber-200">
                  <p className="font-medium">Não enviadas ({resultado.falhas.length}):</p>
                  <ul className="list-disc pl-5">
                    {resultado.falhas.map((f) => <li key={f.id}>{f.nome}: {f.motivo}</li>)}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <>
              <fieldset>
                <legend className={`${labelCls} block mb-1`}>Enviar por</legend>
                <div className="flex gap-4">
                  {([["whatsapp", "WhatsApp"], ["email", "E-mail"]] as const).map(([v, r]) => (
                    <label key={v} className={checkLabelCls}>
                      <input type="radio" name="envio-canal" checked={canal === v} onChange={() => setCanal(v)} className={radioCls} />
                      {r}
                    </label>
                  ))}
                </div>
              </fieldset>
              <div>
                <label htmlFor="envio-modelo" className={`${labelCls} block mb-1`}>Mensagem padrão</label>
                <select id="envio-modelo" value={mensagemId} onChange={(e) => escolherMensagem(e.target.value)} className={selectCls}>
                  <option value="">{mensagens.length ? "-- Escrever uma mensagem --" : "Nenhuma mensagem padrão cadastrada"}</option>
                  {mensagens.map((m) => <option key={m.id} value={m.id}>{m.titulo}</option>)}
                </select>
              </div>
              {canal === "email" && (
                <div>
                  <label htmlFor="envio-assunto" className={`${labelCls} block mb-1`}>Assunto *</label>
                  <input id="envio-assunto" required maxLength={150} value={assunto} onChange={(e) => setAssunto(e.target.value)} className={inputCls} />
                </div>
              )}
              <div>
                <label htmlFor="envio-texto" className={`${labelCls} block mb-1`}>Mensagem *</label>
                <textarea id="envio-texto" required rows={6} maxLength={5000} value={texto} onChange={(e) => setTexto(e.target.value)} className={textareaCls} />
                <p className="text-2xs text-gray-500 mt-1">Campos que são trocados em cada envio: {CAMPOS_MENSAGEM.join(", ")}.</p>
              </div>
              <div>
                <label htmlFor="envio-assinatura" className={`${labelCls} block mb-1`}>Assinatura</label>
                <textarea id="envio-assinatura" rows={2} maxLength={2000} value={assinatura} onChange={(e) => setAssinatura(e.target.value)} className={textareaCls} />
              </div>
              {erro && <p role="alert" className="text-sm text-red-600">{erro}</p>}
            </>
          )}
        </div>
        <div className={modalFooterCls}>
          <Botao variante="secundario" onClick={aoFechar}>{resultado ? "Fechar" : "Cancelar"}</Botao>
          {!resultado && <Botao type="submit" carregando={enviando}>Enviar</Botao>}
        </div>
      </form>
    </Janela>
  );
}

export default EnviarJanela;
