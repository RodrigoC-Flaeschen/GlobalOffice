/*
 * Global Chat do topo: mensagens entre os usuários do mesmo cliente. Mostra quantas
 * mensagens não foram lidas; ao abrir, lista os usuários (quem mandou mensagem
 * primeiro) e a conversa com o escolhido, que se atualiza enquanto está aberta.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Loader2, MessagesSquare, Send } from "lucide-react";
import { api } from "../services/api";
import { useAuth } from "../hooks/useAuth";
import { cn } from "../utils";

interface Contato { id: string; nome: string; naoLidas: number; ultimaEm: string | null }
interface Mensagem { id: number; deId: string; paraId: string; texto: string; createdAt: string }
interface Conversa { mensagens: Mensagem[]; temMais: boolean }

const corpo = <T,>(res: { data: { data?: T } | T }) => ((res.data as { data?: T })?.data ?? res.data) as T;
const INTERVALO_CONTADOR = 30_000;
const INTERVALO_CONVERSA = 5_000;

const hora = (iso: string) => {
  const d = new Date(iso);
  const hoje = new Date().toDateString() === d.toDateString();
  return hoje
    ? d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
};

export default function GlobalChat() {
  const { user } = useAuth();
  const [naoLidas, setNaoLidas] = useState(0);
  const [aberto, setAberto] = useState(false);
  const [contatos, setContatos] = useState<Contato[] | null>(null);
  const [com, setCom] = useState<Contato | null>(null);
  const [mensagens, setMensagens] = useState<Mensagem[] | null>(null);
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const caixa = useRef<HTMLDivElement>(null);
  const fim = useRef<HTMLDivElement>(null);

  const contar = useCallback(() => {
    if (document.visibilityState !== "visible") return;
    api.get("/v1/chat/nao-lidas")
      .then((r) => setNaoLidas(corpo<{ naoLidas: number }>(r).naoLidas ?? 0))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!user) return;
    contar();
    const t = window.setInterval(contar, INTERVALO_CONTADOR);
    return () => window.clearInterval(t);
  }, [user, contar]);

  const carregarConversa = useCallback(async (id: string) => {
    try {
      const c = corpo<Conversa>(await api.get(`/v1/chat/${id}`));
      setMensagens(c.mensagens);
    } catch {
      setMensagens((m) => m ?? []);
    }
  }, []);

  // Conversa aberta: busca as mensagens novas de tempos em tempos.
  useEffect(() => {
    if (!aberto || !com) return;
    const t = window.setInterval(() => {
      if (document.visibilityState === "visible") void carregarConversa(com.id);
    }, INTERVALO_CONVERSA);
    return () => window.clearInterval(t);
  }, [aberto, com, carregarConversa]);

  useEffect(() => {
    fim.current?.scrollIntoView({ block: "end" });
  }, [mensagens]);

  useEffect(() => {
    if (!aberto) return;
    const fora = (e: MouseEvent) => {
      if (caixa.current && !caixa.current.contains(e.target as Node)) setAberto(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setAberto(false);
    document.addEventListener("mousedown", fora);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", fora);
      document.removeEventListener("keydown", esc);
    };
  }, [aberto]);

  if (!user) return null;

  const carregarContatos = async () => {
    try {
      setContatos(corpo<Contato[]>(await api.get("/v1/chat/contatos")));
    } catch {
      setContatos([]);
    }
  };

  const abrir = () => {
    if (aberto) return setAberto(false);
    setAberto(true);
    setCom(null);
    setContatos(null);
    void carregarContatos();
  };

  const abrirConversa = async (c: Contato) => {
    setCom(c);
    setMensagens(null);
    setErro(null);
    await carregarConversa(c.id);
    setNaoLidas((n) => Math.max(0, n - c.naoLidas));
  };

  const voltar = () => {
    setCom(null);
    setContatos(null);
    void carregarContatos();
  };

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!com || !texto.trim() || enviando) return;
    setEnviando(true);
    setErro(null);
    try {
      const m = corpo<Mensagem>(await api.post(`/v1/chat/${com.id}`, { texto: texto.trim() }));
      setMensagens((xs) => [...(xs ?? []), m]);
      setTexto("");
    } catch {
      setErro("Não foi possível enviar. Tente de novo.");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="relative" ref={caixa}>
      <button
        type="button"
        onClick={abrir}
        aria-label={naoLidas ? `Global Chat: ${naoLidas} mensagens não lidas` : "Global Chat"}
        aria-expanded={aberto}
        className="relative flex items-center justify-center w-10 h-10 rounded-full border border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition"
      >
        <MessagesSquare size={18} />
        {naoLidas > 0 && (
          <span aria-hidden="true" className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-semibold flex items-center justify-center">
            {naoLidas > 99 ? "99+" : naoLidas}
          </span>
        )}
      </button>
      {aberto && (
        <div role="dialog" aria-label="Global Chat" className="absolute right-0 mt-2 w-96 max-w-[92vw] rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 shadow-lg z-50 flex flex-col">
          <div className="flex items-center gap-2 px-4 py-2 border-b border-gray-100 dark:border-gray-700">
            {com && (
              <button type="button" onClick={voltar} aria-label="Voltar para a lista" className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
                <ArrowLeft size={16} />
              </button>
            )}
            <span className="text-sm font-semibold text-gray-800 dark:text-white truncate">{com ? com.nome : "Global Chat"}</span>
          </div>

          {!com ? (
            <ul className="max-h-96 overflow-y-auto divide-y divide-gray-100 dark:divide-gray-700">
              {contatos === null && <li className="px-4 py-6 text-center text-xs text-gray-400" role="status">Carregando…</li>}
              {contatos?.length === 0 && <li className="px-4 py-6 text-center text-xs text-gray-400">Nenhum outro usuário ativo neste cliente.</li>}
              {contatos?.map((c) => (
                <li key={c.id}>
                  <button type="button" onClick={() => void abrirConversa(c)} className="w-full flex items-center justify-between gap-2 px-4 py-2.5 text-left hover:bg-gray-50 dark:hover:bg-gray-700/50">
                    <span className="min-w-0">
                      <span className={cn("block text-sm text-gray-800 dark:text-white truncate", c.naoLidas > 0 && "font-semibold")}>{c.nome}</span>
                      {c.ultimaEm && <span className="block text-2xs text-gray-400">Última conversa {hora(c.ultimaEm)}</span>}
                    </span>
                    {c.naoLidas > 0 && (
                      <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-brand-600 text-white text-[11px] font-semibold flex items-center justify-center" aria-label={`${c.naoLidas} não lidas`}>
                        {c.naoLidas}
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <>
              <div className="h-80 overflow-y-auto px-3 py-3 space-y-2 bg-gray-50 dark:bg-gray-900/40" aria-live="polite">
                {mensagens === null && <p className="text-center text-xs text-gray-400" role="status">Carregando…</p>}
                {mensagens?.length === 0 && <p className="text-center text-xs text-gray-400">Nenhuma mensagem ainda. Escreva a primeira.</p>}
                {mensagens?.map((m) => {
                  const minha = m.deId !== com.id;
                  return (
                    <div key={m.id} className={cn("flex", minha ? "justify-end" : "justify-start")}>
                      <div className={cn("max-w-[80%] rounded-2xl px-3 py-1.5 text-sm whitespace-pre-wrap break-words", minha ? "bg-brand-600 text-white" : "bg-white dark:bg-gray-700 text-gray-800 dark:text-gray-100 border border-gray-200 dark:border-gray-600")}>
                        <span className="sr-only">{minha ? "Você:" : `${com.nome}:`}</span>
                        {m.texto}
                        <span className={cn("block text-[10px] mt-0.5", minha ? "text-white/70 text-right" : "text-gray-400")}>{hora(m.createdAt)}</span>
                      </div>
                    </div>
                  );
                })}
                <div ref={fim} />
              </div>
              <form onSubmit={enviar} className="flex items-end gap-2 p-2 border-t border-gray-100 dark:border-gray-700">
                <label htmlFor="global-chat-texto" className="sr-only">Mensagem</label>
                <textarea
                  id="global-chat-texto"
                  rows={1}
                  maxLength={2000}
                  value={texto}
                  onChange={(e) => setTexto(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      e.currentTarget.form?.requestSubmit();
                    }
                  }}
                  placeholder="Escreva uma mensagem"
                  className="flex-1 resize-none rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
                <button type="submit" disabled={!texto.trim() || enviando} aria-label="Enviar" className="h-9 w-9 flex items-center justify-center rounded-lg bg-brand-600 text-white disabled:opacity-50">
                  {enviando ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
                </button>
              </form>
              {erro && <p role="alert" className="px-3 pb-2 text-xs text-red-600">{erro}</p>}
            </>
          )}
        </div>
      )}
    </div>
  );
}
