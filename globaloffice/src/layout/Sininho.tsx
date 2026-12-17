/*
 * Sininho do topo: avisos do usuário (ex.: lead novo no CRM). Confere a cada minuto
 * quantos avisos não foram lidos; ao abrir, mostra os últimos. Clicar num aviso marca
 * como lido e abre a tela dele.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { Bell } from "lucide-react";
import { api } from "../services/api";
import { useAuth } from "../hooks/useAuth";
import { cn } from "../utils";

interface Aviso { id: number; titulo: string; texto: string | null; link: string | null; lidaEm: string | null; createdAt: string }
interface Lista { naoLidas: number; itens: Aviso[] }

const corpo = <T,>(res: { data: { data?: T } | T }) => ((res.data as { data?: T })?.data ?? res.data) as T;
const INTERVALO = 60_000;

function quando(iso: string) {
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  if (min < 24 * 60) return `há ${Math.round(min / 60)} h`;
  return new Date(iso).toLocaleDateString("pt-BR");
}

export default function Sininho() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [naoLidas, setNaoLidas] = useState(0);
  const [aberto, setAberto] = useState(false);
  const [itens, setItens] = useState<Aviso[] | null>(null);
  const caixa = useRef<HTMLDivElement>(null);

  const contar = useCallback(() => {
    if (document.visibilityState !== "visible") return;
    api.get("/v1/notificacoes/nao-lidas")
      .then((r) => setNaoLidas(corpo<{ naoLidas: number }>(r).naoLidas ?? 0))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!user) return;
    contar();
    const t = window.setInterval(contar, INTERVALO);
    return () => window.clearInterval(t);
  }, [user, contar]);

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

  const abrir = async () => {
    if (aberto) return setAberto(false);
    setAberto(true);
    try {
      const l = corpo<Lista>(await api.get("/v1/notificacoes"));
      setItens(l.itens);
      setNaoLidas(l.naoLidas);
    } catch {
      setItens([]);
    }
  };

  const abrirAviso = async (a: Aviso) => {
    if (!a.lidaEm) {
      try {
        setNaoLidas(corpo<{ naoLidas: number }>(await api.post(`/v1/notificacoes/${a.id}/lida`)).naoLidas);
        setItens((xs) => xs?.map((x) => (x.id === a.id ? { ...x, lidaEm: new Date().toISOString() } : x)) ?? xs);
      } catch {
        /* o aviso continua na lista; não impede abrir a tela */
      }
    }
    if (a.link) {
      setAberto(false);
      navigate(a.link);
    }
  };

  const lerTodas = async () => {
    await api.post("/v1/notificacoes/todas/lidas").catch(() => undefined);
    setNaoLidas(0);
    setItens((xs) => xs?.map((x) => ({ ...x, lidaEm: x.lidaEm ?? new Date().toISOString() })) ?? xs);
  };

  return (
    <div className="relative" ref={caixa}>
      <button
        type="button"
        onClick={() => void abrir()}
        aria-label={naoLidas ? `Notificações: ${naoLidas} não lidas` : "Notificações"}
        aria-expanded={aberto}
        className="relative flex items-center justify-center w-10 h-10 rounded-full border border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition"
      >
        <Bell size={18} />
        {naoLidas > 0 && (
          <span aria-hidden="true" className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-semibold flex items-center justify-center">
            {naoLidas > 99 ? "99+" : naoLidas}
          </span>
        )}
      </button>
      {aberto && (
        <div role="dialog" aria-label="Notificações" className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 shadow-lg z-50">
          <div className="flex items-center justify-between px-4 py-2 border-b border-gray-100 dark:border-gray-700">
            <span className="text-sm font-semibold text-gray-800 dark:text-white">Notificações</span>
            {naoLidas > 0 && (
              <button type="button" onClick={() => void lerTodas()} className="text-xs text-brand-600 hover:underline">
                Marcar todas como lidas
              </button>
            )}
          </div>
          <ul className="max-h-96 overflow-y-auto divide-y divide-gray-100 dark:divide-gray-700">
            {itens === null && <li className="px-4 py-6 text-center text-xs text-gray-400" role="status">Carregando…</li>}
            {itens?.length === 0 && <li className="px-4 py-6 text-center text-xs text-gray-400">Nenhuma notificação.</li>}
            {itens?.map((a) => (
              <li key={a.id}>
                <button
                  type="button"
                  onClick={() => void abrirAviso(a)}
                  className={cn("w-full text-left px-4 py-2.5 hover:bg-gray-50 dark:hover:bg-gray-700/50", !a.lidaEm && "bg-brand-50/60 dark:bg-brand-900/20")}
                >
                  <span className="flex items-start gap-2">
                    {!a.lidaEm && <span aria-label="não lida" className="mt-1.5 w-2 h-2 rounded-full bg-brand-600 flex-shrink-0" />}
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-gray-800 dark:text-white">{a.titulo}</span>
                      {a.texto && <span className="block text-xs text-gray-600 dark:text-gray-300 break-words">{a.texto}</span>}
                      <span className="block text-2xs text-gray-400 mt-0.5">{quando(a.createdAt)}</span>
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
