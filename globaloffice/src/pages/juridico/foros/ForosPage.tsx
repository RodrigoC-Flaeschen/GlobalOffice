/*
 * Foros do Jurídico. Duas telas do menu usam este componente:
 *   - Cadastro de Foros: busca rápida, Novo, Editar e Excluir;
 *   - Consulta Foros: filtros (UF, grupo e relatório), mais colunas e Imprimir.
 * A lista vem paginada do servidor (o cliente pode ter milhares de foros).
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { Landmark, Pencil, Plus, Printer, Search, Trash2, X } from "lucide-react";
import {
  labelCls, selectCls, iconBtnCls, searchInputCls,
  thCls, tdCls, thIdCls, tdIdCls, thAcoesCls, tdAcoesCls, trRowCls, tableCardCls, UF_ESTADOS,
} from "../../../styles/form";
import { api } from "../../../services/api";
import { useToast } from "../../../hooks/useToast";
import { useConfirmDialog } from "../../../hooks/useConfirmDialog";
import { useEstadoNaUrl } from "../../../hooks/useEstadoNaUrl";
import { Toast } from "../../../components/common/Toast";
import { ConfirmDialog } from "../../../components/common/ConfirmDialog";
import { Pagination } from "../../../components/common/Pagination";
import { IdBadge } from "../../../components/common/IdBadge";
import { Botao } from "../../../components/ui/Botao";
import { EsqueletoTabela } from "../../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../../components/ui/ErroCarregamento";
import { ListaVazia } from "../../../components/ui/ListaVazia";
import { ThOrdenavel } from "../../../components/ui/ThOrdenavel";
import type { Ordenacao } from "../../../hooks/useOrdenacao";
import { JanelaForo } from "./JanelaForo";
import { GRUPOS_FORO, rotuloGrau, rotuloGrupo, type Foro, type ListaForos } from "./foros";
import { usePermission } from "../../../hooks/usePermission";

const POR_PAGINA = 25;

export default function ForosPage({ modo }: { modo: "cadastro" | "consulta" }) {
  const consulta = modo === "consulta";
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");
  const [uf, setUf] = useEstadoNaUrl<string>("uf", "");
  const [grupo, setGrupo] = useEstadoNaUrl<string>("grupo", "");
  const [situacao, setSituacao] = useEstadoNaUrl<string>("relatorio", "todos");
  const [pagina, setPagina] = useEstadoNaUrl<number>("pagina", 1);
  const [coluna] = useEstadoNaUrl<string>("ordem", "");
  const [direcao, setDirecao] = useEstadoNaUrl<string>("direcao", "asc");
  const [buscaAplicada, setBuscaAplicada] = useState(busca);
  const [, setSearchParams] = useSearchParams();
  const [lista, setLista] = useState<ListaForos | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [janela, setJanela] = useState<{ foro: Foro | null } | null>(null);
  const { toast, showToast } = useToast();
  const pode = usePermission("foros-cadastro");
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();

  // A busca vai ao servidor só quando a pessoa para de digitar.
  useEffect(() => {
    const t = setTimeout(() => setBuscaAplicada(busca.trim()), 300);
    return () => clearTimeout(t);
  }, [busca]);

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErroCarga(false);
    try {
      const params: Record<string, string | number> = { page: pagina, limit: POR_PAGINA };
      if (buscaAplicada) params.busca = buscaAplicada;
      if (uf) params.uf = uf;
      if (grupo) params.grupo = grupo;
      if (situacao !== "todos") params.situacao = situacao;
      if (coluna) { params.ordem = coluna; params.direcao = direcao; }
      const res = await api.get("/v1/juridico/foros", { params });
      setLista(res.data?.data ?? res.data);
    } catch {
      setErroCarga(true);
    } finally {
      setCarregando(false);
    }
  }, [pagina, buscaAplicada, uf, grupo, situacao, coluna, direcao]);

  // Filtro novo volta para a primeira página. Fica num efeito porque duas mudanças no
  // endereço feitas juntas (filtro e página) se sobrepõem.
  const filtros = `${buscaAplicada}|${uf}|${grupo}|${situacao}|${coluna}|${direcao}`;
  const filtrosAntes = useRef(filtros);
  useEffect(() => {
    if (filtrosAntes.current === filtros) return;
    filtrosAntes.current = filtros;
    setPagina(1);
  }, [filtros, setPagina]);

  useEffect(() => { carregar(); }, [carregar]);

  const temFiltro = Boolean(buscaAplicada || uf || grupo || situacao !== "todos");
  const limparFiltros = () =>
    setSearchParams((p) => {
      // Mantém a ordenação escolhida; limpa só os filtros.
      const n = new URLSearchParams();
      for (const k of ["ordem", "direcao"]) { const v = p.get(k); if (v) n.set(k, v); }
      return n;
    }, { replace: true });

  const excluir = (f: Foro) =>
    askConfirm({
      title: "Excluir foro",
      message: `Excluir o foro "${f.descricao}"?`,
      confirmLabel: "Excluir",
      variant: "danger",
      onConfirm: async () => {
        try {
          await api.delete(`/v1/juridico/foros/${f.id}`);
          showToast("success", "Foro excluído.");
          carregar();
        } catch {
          showToast("error", "Não foi possível excluir. Tente novamente.");
        } finally {
          closeDialog();
        }
      },
    });

  const foros = lista?.data ?? [];

  // Ordenação feita no servidor (vale para todas as páginas, não só a que está na tela).
  // Clique no título: 1º crescente, 2º decrescente, 3º volta à ordem por descrição.
  // Coluna e sentido mudam juntos num só passo, para um não apagar o outro no endereço.
  const ordem: Ordenacao<Foro> = {
    itens: foros,
    coluna: coluna || null,
    direcao: direcao === "desc" ? "desc" : "asc",
    alternar: (c) => {
      if (coluna !== c) { setSearchParams((p) => { const n = new URLSearchParams(p); n.set("ordem", c); n.delete("direcao"); n.delete("pagina"); return n; }, { replace: true }); return; }
      if (direcao === "asc") setDirecao("desc");
      else setSearchParams((p) => { const n = new URLSearchParams(p); n.delete("ordem"); n.delete("direcao"); n.delete("pagina"); return n; }, { replace: true });
    },
  };
  const colunas = consulta ? 10 : 6;

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <ConfirmDialog open={dialog.open} title={dialog.title} message={dialog.message} confirmLabel={dialog.confirmLabel} variant={dialog.variant} onConfirm={dialog.onConfirm} onCancel={closeDialog} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">{consulta ? "Consulta Foros" : "Cadastro de Foros"}</h1>
          {lista && (
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
              {lista.pagination.total} {lista.pagination.total === 1 ? "foro" : "foros"}
            </p>
          )}
        </div>
        <div className="flex gap-2 print:hidden">
          {consulta && <Botao variante="secundario" icone={<Printer size={15} />} onClick={() => window.print()}>Imprimir</Botao>}
          {pode.canCreate && <Botao icone={<Plus size={16} />} onClick={() => setJanela({ foro: null })}>Novo</Botao>}
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-3 print:hidden">
        <div className="relative flex-1 min-w-[16rem]">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
          <input type="text" aria-label="Pesquisar foros" placeholder="Pesquisar por descrição, sigla ou comarca..." value={busca} onChange={(e) => setBusca(e.target.value)} className={searchInputCls} />
          {busca && <button aria-label="Limpar" onClick={() => setBusca("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"><X size={13} /></button>}
        </div>
        {consulta && (
          <>
            <div className="w-24">
              <label htmlFor="foros-uf" className={labelCls}>UF</label>
              <select id="foros-uf" value={uf} onChange={(e) => setUf(e.target.value)} className={selectCls}>
                <option value="">Todas</option>
                {UF_ESTADOS.map((u) => <option key={u} value={u}>{u}</option>)}
              </select>
            </div>
            <div className="w-48">
              <label htmlFor="foros-grupo" className={labelCls}>Grupo</label>
              <select id="foros-grupo" value={grupo} onChange={(e) => setGrupo(e.target.value)} className={selectCls}>
                <option value="">Todos</option>
                {GRUPOS_FORO.map((g) => <option key={g.valor} value={g.valor}>{g.rotulo}</option>)}
              </select>
            </div>
            <div className="w-64">
              <label htmlFor="foros-relatorio" className={labelCls}>Relatório</label>
              <select id="foros-relatorio" value={situacao} onChange={(e) => setSituacao(e.target.value)} className={selectCls}>
                <option value="todos">Todos os foros</option>
                <option value="sem-api">Sem parâmetro para os robôs</option>
                <option value="sem-uso">Sem uso no cadastro de processos</option>
              </select>
            </div>
            {temFiltro && <Botao variante="discreto" icone={<X size={15} />} onClick={limparFiltros}>Apagar filtro</Botao>}
          </>
        )}
      </div>

      <div className={tableCardCls}>
        {carregando && !lista ? (
          <EsqueletoTabela colunas={colunas} />
        ) : erroCarga ? (
          <ErroCarregamento oQue="os foros" aoTentarDeNovo={carregar} />
        ) : foros.length === 0 ? (
          temFiltro ? (
            <ListaVazia filtro={{ termo: buscaAplicada || undefined, aoLimpar: limparFiltros }} />
          ) : (
            <ListaVazia icone={<Landmark size={36} strokeWidth={1.5} />} titulo="Nenhum foro cadastrado" acao={pode.canCreate ? { rotulo: "Cadastrar foro", aoClicar: () => setJanela({ foro: null }) } : undefined} />
          )
        ) : (
          <div className="overflow-x-auto" aria-busy={carregando}>
            <table className="w-full text-sm">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  <ThOrdenavel ordem={ordem} campo="descricao" className={thCls}>Descrição</ThOrdenavel>
                  {consulta && <ThOrdenavel ordem={ordem} campo="grau" className={thCls}>Grau</ThOrdenavel>}
                  <ThOrdenavel ordem={ordem} campo="sigla" className={thCls}>Sigla</ThOrdenavel>
                  {consulta && <ThOrdenavel ordem={ordem} campo="comarca" className={thCls}>Comarca</ThOrdenavel>}
                  {consulta && <ThOrdenavel ordem={ordem} campo="numero" className={`${thCls} text-right`}>Vara</ThOrdenavel>}
                  <ThOrdenavel ordem={ordem} campo="uf" className={thCls}>UF</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="regiao" className={thCls}>Região</ThOrdenavel>
                  {consulta && <ThOrdenavel ordem={ordem} campo="grupo" className={thCls}>Grupo</ThOrdenavel>}
                  <ThOrdenavel ordem={ordem} campo="id" className={thIdCls}>Id</ThOrdenavel>
                  <th className={`${thAcoesCls} print:hidden`}>Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {foros.map((f) => (
                  <tr key={f.id} className={trRowCls}>
                    <td className={`${tdCls} font-medium text-gray-800 dark:text-white`}>{f.descricao}</td>
                    {consulta && <td className={tdCls}>{rotuloGrau(f.grau)}</td>}
                    <td className={tdCls}>{f.sigla ?? "—"}</td>
                    {consulta && <td className={tdCls}>{f.comarca ?? "—"}</td>}
                    {consulta && <td className={`${tdCls} text-right tabular-nums`}>{f.numero ?? "—"}</td>}
                    <td className={tdCls}>{f.uf ?? "—"}</td>
                    <td className={tdCls}>{f.regiao ?? "—"}</td>
                    {consulta && <td className={tdCls}>{rotuloGrupo(f.grupo)}</td>}
                    <td className={tdIdCls}><IdBadge id={f.id} /></td>
                    <td className={`${tdAcoesCls} print:hidden`}>
                      <div className="flex items-center justify-center gap-1">
                        <button onClick={() => setJanela({ foro: f })} className={iconBtnCls} title="Editar" aria-label={`Editar ${f.descricao}`}><Pencil size={15} /></button>
                        {pode.canDelete && <button onClick={() => excluir(f)} className={iconBtnCls} title="Excluir" aria-label={`Excluir ${f.descricao}`}><Trash2 size={15} /></button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {lista && (
              <Pagination page={lista.pagination.page} totalPages={lista.pagination.totalPages} total={lista.pagination.total} pageSize={POR_PAGINA} onPageChange={setPagina} />
            )}
          </div>
        )}
      </div>

      {janela && (
        <JanelaForo
          foro={janela.foro}
          aoFechar={() => setJanela(null)}
          aoGravar={(msg) => { setJanela(null); showToast("success", msg); carregar(); }}
        />
      )}
    </div>
  );
}
