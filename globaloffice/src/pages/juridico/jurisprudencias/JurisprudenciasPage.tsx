/*
 * Jurisprudências, duas telas do menu:
 *   - Registro: lista com Novo, alterar, excluir e o acórdão;
 *   - Pesquisa: filtros por listas, datas, publicação e palavras na ementa e na decisão
 *     (todas / qualquer / sem as palavras), com a jurisprudência só para leitura.
 *     Filtra sozinho ao escolher ou digitar (sem botão Filtrar).
 * Filtros no endereço; lista paginada e ordenada pelo servidor (julgamento mais recente).
 */
import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { Eraser, Eye, FileText, Pencil, Plus, Scale, Search, Trash2, X } from "lucide-react";
import {
  labelCls, inputCls, iconBtnCls, searchInputCls,
  thCls, tdCls, thIdCls, tdIdCls, thAcoesCls, tdAcoesCls, trRowCls, tableCardCls, fmtDate,
} from "../../../styles/form";
import { api, getErrorMessage } from "../../../services/api";
import { useToast } from "../../../hooks/useToast";
import { useConfirmDialog } from "../../../hooks/useConfirmDialog";
import { useEstadoNaUrl } from "../../../hooks/useEstadoNaUrl";
import type { Ordenacao } from "../../../hooks/useOrdenacao";
import { Toast } from "../../../components/common/Toast";
import { ConfirmDialog } from "../../../components/common/ConfirmDialog";
import { Pagination } from "../../../components/common/Pagination";
import { IdBadge } from "../../../components/common/IdBadge";
import { Botao } from "../../../components/ui/Botao";
import { EsqueletoTabela } from "../../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../../components/ui/ErroCarregamento";
import { ListaVazia } from "../../../components/ui/ListaVazia";
import { ThOrdenavel } from "../../../components/ui/ThOrdenavel";
import { SelectTabela } from "../../../components/juridico/SelectTabela";
import { abrirArquivoDaApi } from "../../../utils/arquivoProtegido";
import { dados, type Paginado } from "../processos/processos";
import { BASE_JURISPRUDENCIAS as BASE, JanelaJurisprudencia, LISTAS, type Jurisprudencia } from "./JanelaJurisprudencia";
import { usePermission } from "../../../hooks/usePermission";
import { DateInput } from "../../../components/ui/DateInput";

const POR_PAGINA = 25;
const DATAS = [["julgamentoDe", "Julgamento de"], ["julgamentoAte", "até"], ["publicacaoDe", "Publicação de"], ["publicacaoAte", "até"]] as const;
const PALAVRAS = [["Todas", "Todas as palavras"], ["Qualquer", "Qualquer palavra"], ["Sem", "Sem as palavras"]] as const;
const TEXTOS = ["publicacao", ...(["ementa", "decisao"] as const).flatMap((c) => PALAVRAS.map(([s]) => `${c}${s}`))];
const FILTROS = [...LISTAS.map(([k]) => k), ...DATAS.map(([k]) => k), ...TEXTOS];

/** Campo de texto que filtra sozinho quando a pessoa para de digitar. */
function CampoFiltro({ valor, aoMudar, ...props }: { valor: string; aoMudar: (v: string) => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange">) {
  const [texto, setTexto] = useState(valor);
  useEffect(() => { setTexto(valor); }, [valor]);
  useEffect(() => {
    if (texto.trim() === valor) return;
    const t = setTimeout(() => aoMudar(texto.trim()), 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [texto]);
  return <input {...props} value={texto} onChange={(e) => setTexto(e.target.value)} />;
}

export default function JurisprudenciasPage({ modo }: { modo: "registro" | "pesquisa" }) {
  const pesquisa = modo === "pesquisa";
  const [params, setParams] = useSearchParams();
  const [pagina, setPagina] = useEstadoNaUrl<number>("pagina", 1);
  const [lista, setLista] = useState<Paginado<Jurisprudencia> | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [janela, setJanela] = useState<{ jurisprudencia: Jurisprudencia | null } | null>(null);
  const { toast, showToast } = useToast();
  const pode = usePermission("jurisprudencias-registro");
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();

  const filtro = (k: string) => params.get(k) ?? "";
  const mudar = (valores: Record<string, string | number | null>) =>
    setParams((p) => {
      const n = new URLSearchParams(p);
      for (const [k, v] of Object.entries(valores)) { if (v === null || v === "") n.delete(k); else n.set(k, String(v)); }
      n.delete("pagina");
      return n;
    }, { replace: true });

  const filtros = pesquisa ? FILTROS : ["busca"];
  const chave = filtros.map((k) => filtro(k)).join("|") + `|${filtro("ordem")}|${filtro("direcao")}`;
  const carregar = useCallback(async () => {
    setCarregando(true);
    setErroCarga(false);
    try {
      const q: Record<string, string | number> = { page: pagina, limit: POR_PAGINA };
      for (const k of [...filtros, "ordem", "direcao"]) { const v = params.get(k); if (v) q[k] = v; }
      setLista(dados<Paginado<Jurisprudencia>>(await api.get(BASE, { params: q })));
    } catch {
      setErroCarga(true);
    } finally {
      setCarregando(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pagina, chave]);
  useEffect(() => { carregar(); }, [carregar]);

  const temFiltro = filtros.some((k) => filtro(k));
  const limpar = () => setParams((p) => {
    const n = new URLSearchParams();
    for (const k of ["ordem", "direcao"]) { const v = p.get(k); if (v) n.set(k, v); }
    return n;
  }, { replace: true });

  // O servidor começa pelo julgamento mais recente; clicar alterna asc/desc/padrão.
  const coluna = filtro("ordem");
  const direcao = filtro("direcao") === "asc" ? "asc" : "desc";
  const itens = lista?.data ?? [];
  const ordem: Ordenacao<Jurisprudencia> = {
    itens,
    coluna: coluna || null,
    direcao: coluna ? direcao : "asc",
    alternar: (c) => setParams((p) => {
      const n = new URLSearchParams(p);
      n.delete("pagina");
      if (coluna !== c) { n.set("ordem", c); n.set("direcao", "asc"); }
      else if (direcao === "asc") n.set("direcao", "desc");
      else { n.delete("ordem"); n.delete("direcao"); }
      return n;
    }, { replace: true }),
  };

  const nome = (j: Jurisprudencia) => [j.classeProcesso, j.orgaoJulgador, j.dataJulgamento && fmtDate(j.dataJulgamento)].filter(Boolean).join(", ") || `nº ${j.id}`;
  const excluir = (j: Jurisprudencia) => askConfirm({
    title: "Excluir jurisprudência",
    message: `Excluir a jurisprudência ${nome(j)}?`,
    confirmLabel: "Excluir", variant: "danger",
    onConfirm: async () => {
      try {
        await api.delete(`${BASE}/${j.id}`);
        showToast("success", "Jurisprudência excluída.");
        carregar();
      } catch (err) {
        showToast("error", getErrorMessage(err));
      } finally {
        closeDialog();
      }
    },
  });

  const texto = (k: string, rotulo: string, extra = "") => (
    <div className={extra}>
      <label htmlFor={`jurisprudencias-${k}`} className={labelCls}>{rotulo}</label>
      <CampoFiltro id={`jurisprudencias-${k}`} type="search" valor={filtro(k)} aoMudar={(v) => mudar({ [k]: v })} className={inputCls} />
    </div>
  );

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <ConfirmDialog open={dialog.open} title={dialog.title} message={dialog.message} confirmLabel={dialog.confirmLabel} variant={dialog.variant} onConfirm={dialog.onConfirm} onCancel={closeDialog} />
      {janela && (
        <JanelaJurisprudencia
          jurisprudencia={janela.jurisprudencia}
          somenteLeitura={pesquisa}
          aoFechar={() => setJanela(null)}
          aoGravar={(msg) => { setJanela(null); showToast("success", msg); carregar(); }}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">{pesquisa ? "Pesquisa Jurisprudências" : "Registro de Jurisprudências"}</h1>
          {lista && <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{lista.pagination.total} {lista.pagination.total === 1 ? "jurisprudência" : "jurisprudências"}</p>}
        </div>
        {pesquisa && <Botao variante="secundario" icone={<Eraser size={15} />} onClick={limpar}>Apagar filtro</Botao>}
        {!pesquisa && pode.canCreate && <Botao icone={<Plus size={15} />} onClick={() => setJanela({ jurisprudencia: null })}>Novo</Botao>}
      </div>

      {!pesquisa && (
        <div className="relative">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
          <CampoFiltro aria-label="Pesquisar jurisprudências" placeholder="Pesquisar por classe, órgão, relator, publicação, ementa ou decisão..."
            valor={filtro("busca")} aoMudar={(v) => mudar({ busca: v })} className={searchInputCls} />
          {filtro("busca") && <button aria-label="Limpar" onClick={() => mudar({ busca: null })} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"><X size={13} /></button>}
        </div>
      )}

      {pesquisa && (
        <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {LISTAS.map(([k, rotulo, tipo, nomeItem]) => (
              <SelectTabela key={k} id={`jurisprudencias-${k}`} rotulo={rotulo} tipo={tipo} nomeItem={nomeItem}
                valor={filtro(k) ? Number(filtro(k)) : null} aoMudar={(v) => mudar({ [k]: v })} />
            ))}
            {DATAS.map(([k, rotulo]) => (
              <div key={k}>
                <label htmlFor={`jurisprudencias-${k}`} className={labelCls}>{rotulo}</label>
                <DateInput id={`jurisprudencias-${k}`} value={filtro(k)} onChange={(e) => mudar({ [k]: e.target.value })} className={inputCls} />
              </div>
            ))}
            {texto("publicacao", "Publicação", "lg:col-span-4 sm:col-span-2")}
          </div>
          {(["ementa", "decisao"] as const).map((c) => (
            <fieldset key={c} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <legend className={`${labelCls} mb-1`}>{c === "ementa" ? "Ementa" : "Decisão"}</legend>
              {PALAVRAS.map(([s, rotulo]) => texto(`${c}${s}`, rotulo))}
            </fieldset>
          ))}
        </div>
      )}

      <div className={tableCardCls}>
        {carregando && !lista ? (
          <EsqueletoTabela colunas={8} />
        ) : erroCarga ? (
          <ErroCarregamento oQue="as jurisprudências" aoTentarDeNovo={carregar} />
        ) : itens.length === 0 ? (
          temFiltro ? (
            <ListaVazia filtro={{ termo: filtro("busca") || undefined, aoLimpar: limpar }} />
          ) : (
            <ListaVazia icone={<Scale size={36} strokeWidth={1.5} />} titulo="Nenhuma jurisprudência registrada"
              descricao={pesquisa ? "Registre as decisões em Registro de Jurisprudências." : undefined}
              acao={!pesquisa && pode.canCreate ? { rotulo: "Cadastrar jurisprudência", aoClicar: () => setJanela({ jurisprudencia: null }) } : undefined} />
          )
        ) : (
          <div className="overflow-x-auto" aria-busy={carregando}>
            <table className="w-full text-sm">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  <ThOrdenavel ordem={ordem} campo="classeProcesso" className={thCls}>Classe do processo</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="ramoDireito" className={thCls}>Ramo do direito</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="orgaoJulgador" className={thCls}>Órgão julgador</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="dataJulgamento" className={thCls}>Julgamento</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="dataPublicacao" className={thCls}>Publicação</ThOrdenavel>
                  <th className={thCls}>Ementa</th>
                  <ThOrdenavel ordem={ordem} campo="id" className={thIdCls}>Id</ThOrdenavel>
                  <th className={thAcoesCls}>Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {itens.map((j) => {
                  const btn = (titulo: string, icone: React.ReactNode, onClick: () => void) => (
                    <button onClick={onClick} className={iconBtnCls} title={titulo} aria-label={`${titulo}: ${nome(j)}`}>{icone}</button>
                  );
                  return (
                    <tr key={j.id} className={trRowCls}>
                      <td className={`${tdCls} !whitespace-normal`}>{j.classeProcesso ?? "—"}</td>
                      <td className={`${tdCls} !whitespace-normal`}>{j.ramoDireito ?? "—"}</td>
                      <td className={`${tdCls} !whitespace-normal`}>{j.orgaoJulgador ?? "—"}</td>
                      <td className={`${tdCls} whitespace-nowrap tabular-nums`}>{j.dataJulgamento ? fmtDate(j.dataJulgamento) : "—"}</td>
                      <td className={tdCls}>
                        <div className="whitespace-nowrap tabular-nums">{j.dataPublicacao ? fmtDate(j.dataPublicacao) : "—"}</div>
                        {j.publicacao && <div className="text-xs text-gray-500 dark:text-gray-400">{j.publicacao}</div>}
                      </td>
                      <td className={`${tdCls} !whitespace-normal min-w-[18rem]`}><p className="line-clamp-2" title={j.ementa}>{j.ementa}</p></td>
                      <td className={tdIdCls}><IdBadge id={j.id} /></td>
                      <td className={tdAcoesCls}>
                        <div className="flex items-center justify-center gap-0.5">
                          {pesquisa ? (
                            btn("Ver jurisprudência", <Eye size={15} />, () => setJanela({ jurisprudencia: j }))
                          ) : (
                            <>
                              {btn("Alterar", <Pencil size={15} />, () => setJanela({ jurisprudencia: j }))}
                              {pode.canDelete && btn("Excluir", <Trash2 size={15} />, () => excluir(j))}
                            </>
                          )}
                          {j.acordaoNome && btn("Abrir o acórdão", <FileText size={15} />, () =>
                            abrirArquivoDaApi(`${BASE}/${j.id}/acordao`, j.acordaoNome ?? undefined, "abrir").catch((err) => showToast("error", getErrorMessage(err))))}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {lista && <Pagination page={lista.pagination.page} totalPages={lista.pagination.totalPages} total={lista.pagination.total} pageSize={POR_PAGINA} onPageChange={setPagina} />}
          </div>
        )}
      </div>
    </div>
  );
}
