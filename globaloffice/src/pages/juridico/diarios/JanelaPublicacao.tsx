/*
 * Janela com a publicação completa: texto com as palavras destacadas, dados do diário,
 * processo vinculado (ou a escolha do processo), etapas, marcar como lida, lançar prazo
 * e o histórico de ocorrências.
 */
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { AlarmClock, CalendarClock, Check, Eye, EyeOff, Link2, Sparkles, Unlink, X } from "lucide-react";
import {
  iconBtnCls, modalOverlayCls, modalBoxCls, modalHeaderCls, modalTitleCls, modalFooterCls,
  tabBarCls, tabCls, tabActiveCls, formAlertCls, fmtDate,
} from "../../../styles/form";
import { api, getErrorMessage } from "../../../services/api";
import { Janela } from "../../../components/ui/Janela";
import { Botao } from "../../../components/ui/Botao";
import { EtiquetaStatus } from "../../../components/ui/EtiquetaStatus";
import { EscolherProcesso } from "../../../components/juridico/EscolherProcesso";
import { dados } from "../processos/processos";
import { PROXIMA, STATUS, partesDestacadas, type DetalhePublicacao, type StatusPublicacao } from "./diarios";
import { usePermission } from "../../../hooks/usePermission";

interface Props {
  id: number;
  destaques: string[];
  aoFechar: () => void;
  /** Algo mudou (etapa, lida, processo): a lista precisa recarregar. */
  aoMudar: () => void;
  /** Abre a janela de prazo para esta publicação (sem ela, o botão não aparece). */
  aoLancarPrazo?: (p: DetalhePublicacao) => void;
  /** Abre a análise com IA ou os prazos sugeridos pela IA (sem ela, os botões não aparecem). */
  aoUsarIa?: (tipo: "analise" | "prazos", p: DetalhePublicacao) => void;
}

export function JanelaPublicacao({ id, destaques, aoFechar, aoMudar, aoLancarPrazo, aoUsarIa }: Props) {
  const [p, setP] = useState<DetalhePublicacao | null>(null);
  const [aba, setAba] = useState<"texto" | "ocorrencias">("texto");
  const [escolhendo, setEscolhendo] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const pode = usePermission(["diarios-gestor", "diarios-publicacoes"]);
  const [erro, setErro] = useState("");

  useEffect(() => {
    api.get(`/v1/juridico/publicacoes/${id}`)
      .then((r) => setP(dados<DetalhePublicacao>(r)))
      .catch((e) => setErro(getErrorMessage(e)));
  }, [id]);

  /** Faz a mudança; a API devolve a publicação atualizada. */
  const fazer = async (chamada: Promise<{ data?: { data?: DetalhePublicacao } & DetalhePublicacao }>) => {
    setOcupado(true);
    setErro("");
    try {
      setP(dados<DetalhePublicacao>(await chamada));
      aoMudar();
    } catch (e) {
      setErro(getErrorMessage(e));
    } finally {
      setOcupado(false);
    }
  };
  const status = (s: StatusPublicacao) => fazer(api.patch(`/v1/juridico/publicacoes/${id}/status`, { status: s }));
  const vincular = (processoId: number | null) => {
    setEscolhendo(false);
    fazer(api.patch(`/v1/juridico/publicacoes/${id}/processo`, { processoId }));
  };

  const proxima = p ? PROXIMA[p.status] : null;
  const info: [string, string | null][] = p ? [
    ["Publicação", fmtDate(p.dataPublicacao)],
    ["Divulgação", p.dataDivulgacao ? fmtDate(p.dataDivulgacao) : null],
    ["Diário", [p.diario, p.edicao ? `edição ${p.edicao}` : null, p.paginaInicial ? `pág. ${p.paginaInicial}${p.paginaFinal && p.paginaFinal !== p.paginaInicial ? `-${p.paginaFinal}` : ""}` : null].filter(Boolean).join(" · ") || null],
    ["Órgão", p.orgao],
    ["Vara", p.vara],
    ["Local", [p.cidade, p.uf].filter(Boolean).join(" / ") || null],
    ["Advogado", [p.advogado, p.oab ? `OAB ${p.oab}` : null].filter(Boolean).join(" · ") || null],
    ["Nº publicado", p.numeroProcesso],
  ] : [];

  return (
    <Janela aoFechar={aoFechar} className={modalOverlayCls}>
      <div className={`${modalBoxCls} my-auto max-w-4xl`}>
        <div className={modalHeaderCls}>
          <h2 className={modalTitleCls}>Publicação{p ? ` de ${fmtDate(p.dataPublicacao)}` : ""}</h2>
          <div className="flex items-center gap-2">
            {p && <EtiquetaStatus status={p.status} tom={STATUS[p.status].tom} rotulo={STATUS[p.status].rotulo} />}
            <button type="button" aria-label="Fechar" onClick={aoFechar} className={iconBtnCls}><X size={18} /></button>
          </div>
        </div>
        <div className={tabBarCls} role="tablist">
          <button type="button" role="tab" aria-selected={aba === "texto"} className={aba === "texto" ? tabActiveCls : tabCls} onClick={() => setAba("texto")}>Conteúdo</button>
          <button type="button" role="tab" aria-selected={aba === "ocorrencias"} className={aba === "ocorrencias" ? tabActiveCls : tabCls} onClick={() => setAba("ocorrencias")}>Ocorrências{p ? ` (${p.ocorrencias.length})` : ""}</button>
        </div>
        <div className="p-6 space-y-4">
          {!p && !erro && <p className="text-sm text-gray-500">Carregando...</p>}
          {p && aba === "texto" && (
            <>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 text-sm">
                {info.filter(([, v]) => v).map(([k, v]) => (
                  <div key={k} className="flex gap-2"><dt className="text-gray-500 dark:text-gray-400 w-28 shrink-0">{k}</dt><dd className="text-gray-800 dark:text-gray-100">{v}</dd></div>
                ))}
              </dl>

              <div className="rounded-xl border border-gray-100 dark:border-gray-700 p-3 text-sm">
                {p.processoId && !escolhendo ? (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-gray-500 dark:text-gray-400">Processo: </span>
                      <Link to={`/juridico/processos/cadastro/${p.processoId}`} className="font-medium text-brand-600 hover:underline">{p.pasta ?? p.numero}</Link>
                      {p.cliente && <span className="text-gray-600 dark:text-gray-300"> · {p.cliente}{p.adverso ? ` x ${p.adverso}` : ""}</span>}
                    </div>
                    <div className="flex gap-1">
                      <button type="button" onClick={() => setEscolhendo(true)} className={iconBtnCls} title="Trocar processo" aria-label="Trocar processo"><Link2 size={15} /></button>
                      <button type="button" onClick={() => vincular(null)} className={iconBtnCls} title="Desfazer vínculo" aria-label="Desfazer vínculo com o processo"><Unlink size={15} /></button>
                    </div>
                  </div>
                ) : (
                  <div>
                    {!escolhendo && <p className="text-gray-600 dark:text-gray-300 mb-2">Esta publicação não está ligada a um processo cadastrado.</p>}
                    <EscolherProcesso id="publicacao-processo" rotulo="Vincular ao processo" processo={null} mostrarPartes={false} aoEscolher={(pid) => pid && vincular(pid)} />
                  </div>
                )}
              </div>

              {p.cabecalho && <p className="text-xs text-gray-500 dark:text-gray-400 whitespace-pre-wrap">{p.cabecalho}</p>}
              <div className="max-h-[45vh] overflow-y-auto rounded-xl bg-gray-50 dark:bg-gray-900/40 p-4 text-sm leading-relaxed text-gray-800 dark:text-gray-100 whitespace-pre-wrap" data-testid="conteudo-publicacao">
                {partesDestacadas(p.conteudo, destaques).map((t, i) =>
                  t.destaque ? <mark key={i} className="bg-yellow-200 dark:bg-yellow-500/40 rounded px-0.5">{t.texto}</mark> : <span key={i}>{t.texto}</span>,
                )}
              </div>
            </>
          )}
          {p && aba === "ocorrencias" && (
            p.ocorrencias.length === 0 ? <p className="text-sm text-gray-500">Nenhuma ocorrência.</p> : (
              <ol className="space-y-2 text-sm">
                {p.ocorrencias.map((o) => (
                  <li key={o.id} className="flex gap-3">
                    <span className="text-gray-500 dark:text-gray-400 whitespace-nowrap">{fmtDate(o.data)} {o.data.slice(11, 16)}</span>
                    <span className="text-gray-800 dark:text-gray-100">{o.ocorrencia}{o.usuario ? ` · ${o.usuario}` : ""}{o.observacao && <span className="block text-xs text-gray-500">{o.observacao}</span>}</span>
                  </li>
                ))}
              </ol>
            )
          )}
          {erro && <p className={formAlertCls} role="alert">{erro}</p>}
        </div>
        {p && (
          <div className={`${modalFooterCls} flex-wrap`}>
            {pode.canEdit && <Botao type="button" variante="discreto" icone={p.lida ? <EyeOff size={15} /> : <Eye size={15} />} disabled={ocupado} onClick={() => fazer(api.patch(`/v1/juridico/publicacoes/${id}/lida`, { lida: !p.lida }))}>
              {p.lida ? "Marcar como não lida" : "Marcar como lida"}
            </Botao>}
            {aoUsarIa && <Botao type="button" variante="secundario" icone={<Sparkles size={15} />} disabled={ocupado} onClick={() => aoUsarIa("analise", p)}>Análise com IA</Botao>}
            {aoUsarIa && aoLancarPrazo && <Botao type="button" variante="secundario" icone={<CalendarClock size={15} />} disabled={ocupado} onClick={() => aoUsarIa("prazos", p)}>Prazos sugeridos pela IA</Botao>}
            {aoLancarPrazo && <Botao type="button" variante="secundario" icone={<AlarmClock size={15} />} disabled={ocupado} onClick={() => aoLancarPrazo(p)}>Lançar prazo</Botao>}
            {pode.canEdit && proxima && <Botao type="button" icone={<Check size={15} />} carregando={ocupado} onClick={() => status(proxima)}>{STATUS[proxima].acao}</Botao>}
            {pode.canEdit && p.status !== "recente" && <Botao type="button" variante="discreto" disabled={ocupado} onClick={() => status("recente")}>{STATUS.recente.acao}</Botao>}
          </div>
        )}
      </div>
    </Janela>
  );
}
