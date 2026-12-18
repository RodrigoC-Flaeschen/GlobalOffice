/*
 * Campo do link da reunião virtual nos compromissos da agenda: aceita o link colado
 * (ZOOM, Meet, Teams) ou cria a reunião no ZOOM pela conta configurada do cliente.
 */
import { useState } from "react";
import { isAxiosError } from "axios";
import { ExternalLink, Loader2, Video } from "lucide-react";
import { api, getErrorMessage } from "../../services/api";
import { inputCls, labelCls } from "../../styles/form";

interface Props {
  id: string;
  valor: string;
  aoMudar: (link: string) => void;
  /** Dados do compromisso para criar a reunião no ZOOM. */
  reuniao: { topico: string; data: string; horaInicio: string; horaFim?: string | null };
}

/** Só abre link https (nunca outro tipo de endereço). */
const linkSeguro = (v: string | null | undefined) => (v && /^https:\/\//i.test(v.trim()) ? v.trim() : null);

export function LinkReuniaoCampo({ id, valor, aoMudar, reuniao }: Props) {
  const [criando, setCriando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const abrir = linkSeguro(valor);
  const invalido = !!valor.trim() && !abrir;

  const criarNoZoom = async () => {
    setAviso(null);
    if (!reuniao.data || !reuniao.horaInicio) {
      setAviso("Preencha a data e a hora de início antes de criar a reunião.");
      return;
    }
    setCriando(true);
    try {
      const r = await api.post("/v1/administrativo/zoom/reuniao", {
        topico: reuniao.topico || "Reunião",
        data: reuniao.data,
        horaInicio: reuniao.horaInicio,
        horaFim: reuniao.horaFim || null,
      });
      const { link } = (r.data?.data ?? r.data) as { link: string };
      aoMudar(link);
    } catch (err) {
      const status = isAxiosError(err) ? err.response?.status : undefined;
      setAviso(status === 400 || status === 403 || status === 502 ? getErrorMessage(err) : "Não foi possível criar a reunião no ZOOM. Tente de novo.");
    } finally {
      setCriando(false);
    }
  };

  return (
    <div>
      <label htmlFor={id} className={labelCls}>Link da reunião</label>
      <div className="flex gap-2">
        <input
          id={id}
          type="url"
          value={valor}
          onChange={(e) => aoMudar(e.target.value)}
          placeholder="https://… (ZOOM, Meet ou Teams)"
          className={inputCls}
          aria-invalid={invalido}
        />
        {abrir && (
          <a href={abrir} target="_blank" rel="noopener noreferrer" title="Abrir a reunião" aria-label="Abrir a reunião"
            className="shrink-0 flex items-center justify-center w-10 rounded-lg border border-gray-200 dark:border-gray-600 text-brand-600 hover:bg-gray-50 dark:hover:bg-gray-700">
            <ExternalLink size={15} />
          </a>
        )}
        <button type="button" onClick={() => void criarNoZoom()} disabled={criando}
          className="shrink-0 inline-flex items-center gap-1.5 rounded-lg border border-gray-200 dark:border-gray-600 px-3 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-60">
          {criando ? <Loader2 size={15} className="animate-spin" /> : <Video size={15} />}
          Criar no ZOOM
        </button>
      </div>
      {invalido && <p className="mt-1 text-xs text-red-600">Use o endereço completo, começando com https://</p>}
      {aviso && <p role="alert" className="mt-1 text-xs text-red-600">{aviso}</p>}
    </div>
  );
}
