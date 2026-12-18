/*
 * Ajuda on-line (botão "?" do topo): a pessoa escreve ou fala a dúvida, ou escolhe um
 * assunto pronto, e a IA responde como fazer no sistema, a partir da tela em que ela está
 * e só com as telas que ela enxerga no menu. A resposta pode ser ouvida.
 * Pergunta sem resposta fica registrada para a Qualidata.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "react-router";
import { CircleHelp, Loader2, Mic, MicOff, Send, Volume2, VolumeX } from "lucide-react";
import { api } from "../services/api";
import { useAuth } from "../hooks/useAuth";
import { useMenu } from "../hooks/useMenu";
import type { MenuItem } from "../types/menu.types";
import { cn } from "../utils";

interface Resposta { respondida: boolean; resposta: string; ia?: string }

const ASSUNTOS = [
  "Como cadastro um cliente?",
  "Como emito um boleto?",
  "Como registro um prazo processual?",
  "Como libero uma tela para um usuário?",
  "Como registro o ponto?",
  "Como agendo uma reunião virtual?",
];

/** Telas do menu com o caminho completo (ex.: "Financeiro > Boletos > Cadastro de Boletos"). */
function telasDoMenu(items: MenuItem[]): { caminho: string; path: string }[] {
  return items.flatMap((i) => [
    ...(i.path ? [{ caminho: i.label, path: i.path }] : []),
    ...(i.children ?? []).map((c) => ({ caminho: `${i.label} > ${c.label}`, path: c.path })),
    ...(i.subGroups ?? []).flatMap((g) => g.children.map((c) => ({ caminho: `${i.label} > ${g.label} > ${c.label}`, path: c.path }))),
  ]);
}

// Reconhecimento de voz do navegador (Chrome e Edge). Tipos mínimos, sem dependência.
interface Reconhecimento {
  lang: string;
  interimResults: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
}
type ConstrutorReconhecimento = new () => Reconhecimento;
const Reconhecedor = (): ConstrutorReconhecimento | undefined => {
  const w = window as unknown as { SpeechRecognition?: ConstrutorReconhecimento; webkitSpeechRecognition?: ConstrutorReconhecimento };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};

export default function AjudaOnline() {
  const { user } = useAuth();
  const { menu } = useMenu();
  const { pathname } = useLocation();
  const [aberto, setAberto] = useState(false);
  const [pergunta, setPergunta] = useState("");
  const [resposta, setResposta] = useState<Resposta | null>(null);
  const [perguntando, setPerguntando] = useState(false);
  const [ouvindo, setOuvindo] = useState(false);
  const [falando, setFalando] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);
  const reconhecimento = useRef<Reconhecimento | null>(null);

  const telas = useMemo(() => telasDoMenu(menu?.items ?? []), [menu]);
  const telaAtual = telas.find((t) => t.path === pathname)?.caminho;
  const podeFalar = typeof window !== "undefined" && "speechSynthesis" in window;
  const podeOuvir = !!Reconhecedor();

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

  // Fechou a janela: para a voz e o microfone.
  useEffect(() => {
    if (aberto) return;
    reconhecimento.current?.stop();
    if (podeFalar) window.speechSynthesis.cancel();
    setFalando(false);
  }, [aberto, podeFalar]);

  if (!user) return null;

  const perguntar = async (texto: string) => {
    const q = texto.trim();
    if (!q || perguntando) return;
    setPergunta(q);
    setPerguntando(true);
    setResposta(null);
    try {
      const r = await api.post("/v1/ajuda/perguntar", { pergunta: q, tela: telaAtual, telas: telas.map((t) => t.caminho) });
      setResposta((r.data?.data ?? r.data) as Resposta);
    } catch {
      setResposta({ respondida: false, resposta: "Não consegui responder agora. Tente de novo em instantes." });
    } finally {
      setPerguntando(false);
    }
  };

  const microfone = () => {
    if (ouvindo) {
      reconhecimento.current?.stop();
      return;
    }
    const R = Reconhecedor();
    if (!R) return;
    const rec = new R();
    rec.lang = "pt-BR";
    rec.interimResults = false;
    rec.onresult = (e) => {
      const texto = Array.from(e.results).map((r) => r[0]?.transcript ?? "").join(" ").trim();
      if (texto) void perguntar(texto);
    };
    rec.onend = () => setOuvindo(false);
    rec.onerror = () => setOuvindo(false);
    reconhecimento.current = rec;
    setOuvindo(true);
    rec.start();
  };

  const ouvir = () => {
    if (!resposta || !podeFalar) return;
    if (falando) {
      window.speechSynthesis.cancel();
      setFalando(false);
      return;
    }
    const fala = new SpeechSynthesisUtterance(resposta.resposta);
    fala.lang = "pt-BR";
    fala.onend = () => setFalando(false);
    setFalando(true);
    window.speechSynthesis.speak(fala);
  };

  return (
    <div className="relative" ref={caixa}>
      <button
        type="button"
        onClick={() => setAberto((a) => !a)}
        aria-label="Ajuda on-line"
        aria-expanded={aberto}
        className="flex items-center justify-center w-10 h-10 rounded-full border border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition"
      >
        <CircleHelp size={18} />
      </button>
      {aberto && (
        <div role="dialog" aria-label="Ajuda on-line" className="absolute right-0 mt-2 w-[26rem] max-w-[92vw] rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 shadow-lg z-50">
          <div className="px-4 py-2 border-b border-gray-100 dark:border-gray-700">
            <span className="text-sm font-semibold text-gray-800 dark:text-white">Ajuda on-line</span>
            {telaAtual && <span className="block text-2xs text-gray-400 truncate">Você está em: {telaAtual}</span>}
          </div>

          <div className="p-4 space-y-3 max-h-[70vh] overflow-y-auto">
            {!resposta && !perguntando && (
              <div>
                <p className="text-xs text-gray-500 mb-2">Assuntos mais procurados</p>
                <div className="flex flex-wrap gap-1.5">
                  {ASSUNTOS.map((a) => (
                    <button key={a} type="button" onClick={() => void perguntar(a)}
                      className="rounded-full border border-gray-200 dark:border-gray-600 px-2.5 py-1 text-xs text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700">
                      {a}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {perguntando && (
              <p role="status" className="flex items-center gap-2 text-sm text-gray-500"><Loader2 size={15} className="animate-spin" /> Procurando a resposta…</p>
            )}

            {resposta && (
              <div className={cn("rounded-lg p-3 text-sm whitespace-pre-wrap", resposta.respondida ? "bg-brand-50 dark:bg-brand-900/20 text-gray-800 dark:text-gray-100" : "bg-amber-50 dark:bg-amber-900/20 text-amber-800 dark:text-amber-200")}>
                <p className="text-2xs text-gray-500 mb-1">{pergunta}</p>
                <div aria-live="polite">{resposta.resposta}</div>
                <div className="mt-2 flex items-center justify-between gap-2">
                  {resposta.ia ? <span className="text-2xs text-gray-400">Resposta gerada por IA ({resposta.ia}). Confira antes de seguir.</span> : <span />}
                  {podeFalar && resposta.respondida && (
                    <button type="button" onClick={ouvir} className="inline-flex items-center gap-1 text-xs text-brand-600 hover:underline">
                      {falando ? <VolumeX size={14} /> : <Volume2 size={14} />} {falando ? "Parar" : "Ouvir"}
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          <form onSubmit={(e) => { e.preventDefault(); void perguntar(pergunta); }} className="flex items-end gap-2 p-2 border-t border-gray-100 dark:border-gray-700">
            <label htmlFor="ajuda-pergunta" className="sr-only">Sua pergunta</label>
            <textarea
              id="ajuda-pergunta"
              rows={2}
              maxLength={1000}
              value={pergunta}
              onChange={(e) => setPergunta(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  e.currentTarget.form?.requestSubmit();
                }
              }}
              placeholder="Escreva sua dúvida sobre o sistema"
              className="flex-1 resize-none rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
            {podeOuvir && (
              <button type="button" onClick={microfone} aria-label={ouvindo ? "Parar de ouvir" : "Perguntar falando"} aria-pressed={ouvindo}
                className={cn("h-9 w-9 flex items-center justify-center rounded-lg border", ouvindo ? "border-red-300 bg-red-50 text-red-600" : "border-gray-200 dark:border-gray-600 text-gray-500")}>
                {ouvindo ? <MicOff size={16} /> : <Mic size={16} />}
              </button>
            )}
            <button type="submit" disabled={!pergunta.trim() || perguntando} aria-label="Perguntar" className="h-9 w-9 flex items-center justify-center rounded-lg bg-brand-600 text-white disabled:opacity-50">
              <Send size={16} />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
