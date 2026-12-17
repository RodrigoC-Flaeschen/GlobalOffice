/*
 * Cadastro de Prepostos (Jurídico, Audiências): busca por nome, CPF ou e-mail,
 * colunas ordenáveis, Novo, Editar e Excluir. Lista paginada pelo servidor.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { Pencil, Plus, Search, Trash2, UserRound, X } from "lucide-react";
import {
  iconBtnCls, searchInputCls, maskCpf,
  thCls, tdCls, thIdCls, tdIdCls, thAcoesCls, tdAcoesCls, trRowCls, tableCardCls,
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
import { dados, type Paginado } from "../processos/processos";
import { JanelaPreposto } from "./JanelaPreposto";
import type { Preposto } from "./audiencias";
import { usePermission } from "../../../hooks/usePermission";

const POR_PAGINA = 25;

export default function PrepostosPage() {
  const [params, setParams] = useSearchParams();
  const [pagina, setPagina] = useEstadoNaUrl<number>("pagina", 1);
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");
  const [buscaAplicada, setBuscaAplicada] = useState(busca);
  const [lista, setLista] = useState<Paginado<Preposto> | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [janela, setJanela] = useState<{ preposto: Preposto | null } | null>(null);
  const { toast, showToast } = useToast();
  const pode = usePermission("prepostos");
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();

  useEffect(() => {
    const t = setTimeout(() => setBuscaAplicada(busca.trim()), 300);
    return () => clearTimeout(t);
  }, [busca]);
  const buscaAntes = useRef(buscaAplicada);
  useEffect(() => {
    if (buscaAntes.current === buscaAplicada) return;
    buscaAntes.current = buscaAplicada;
    setPagina(1);
  }, [buscaAplicada, setPagina]);

  const coluna = params.get("ordem") ?? "";
  const direcao = params.get("direcao") === "desc" ? "desc" : "asc";
  const carregar = useCallback(async () => {
    setCarregando(true);
    setErroCarga(false);
    try {
      const q: Record<string, string | number> = { page: pagina, limit: POR_PAGINA };
      if (buscaAplicada) q.busca = buscaAplicada;
      if (coluna) { q.ordem = coluna; q.direcao = direcao; }
      setLista(dados<Paginado<Preposto>>(await api.get("/v1/juridico/prepostos", { params: q })));
    } catch {
      setErroCarga(true);
    } finally {
      setCarregando(false);
    }
  }, [pagina, buscaAplicada, coluna, direcao]);
  useEffect(() => { carregar(); }, [carregar]);

  const prepostos = lista?.data ?? [];
  const ordem: Ordenacao<Preposto> = {
    itens: prepostos,
    coluna: coluna || null,
    direcao,
    alternar: (c) => setParams((p) => {
      const n = new URLSearchParams(p);
      n.delete("pagina");
      if (coluna !== c) { n.set("ordem", c); n.delete("direcao"); }
      else if (direcao === "asc") n.set("direcao", "desc");
      else { n.delete("ordem"); n.delete("direcao"); }
      return n;
    }, { replace: true }),
  };

  const excluir = (p: Preposto) => askConfirm({
    title: "Excluir preposto", message: `Excluir o preposto ${p.nome}?`, confirmLabel: "Excluir", variant: "danger",
    onConfirm: async () => {
      try {
        await api.delete(`/v1/juridico/prepostos/${p.id}`);
        showToast("success", "Preposto excluído.");
        carregar();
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
      {janela && (
        <JanelaPreposto
          preposto={janela.preposto}
          aoFechar={() => setJanela(null)}
          aoGravar={(msg) => { setJanela(null); showToast("success", msg); carregar(); }}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">Cadastro de Prepostos</h1>
          {lista && <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{lista.pagination.total} {lista.pagination.total === 1 ? "preposto" : "prepostos"}</p>}
        </div>
        {pode.canCreate && <Botao icone={<Plus size={16} />} onClick={() => setJanela({ preposto: null })}>Novo</Botao>}
      </div>

      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input type="text" aria-label="Pesquisar prepostos" placeholder="Pesquisar por nome, CPF ou e-mail..." value={busca} onChange={(e) => setBusca(e.target.value)} className={searchInputCls} />
        {busca && <button aria-label="Limpar" onClick={() => setBusca("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"><X size={13} /></button>}
      </div>

      <div className={tableCardCls}>
        {carregando && !lista ? (
          <EsqueletoTabela colunas={6} />
        ) : erroCarga ? (
          <ErroCarregamento oQue="os prepostos" aoTentarDeNovo={carregar} />
        ) : prepostos.length === 0 ? (
          buscaAplicada ? (
            <ListaVazia filtro={{ termo: buscaAplicada, aoLimpar: () => setBusca("") }} />
          ) : (
            <ListaVazia icone={<UserRound size={36} strokeWidth={1.5} />} titulo="Nenhum preposto cadastrado" acao={pode.canCreate ? { rotulo: "Cadastrar preposto", aoClicar: () => setJanela({ preposto: null }) } : undefined} />
          )
        ) : (
          <div className="overflow-x-auto" aria-busy={carregando}>
            <table className="w-full text-sm">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  <ThOrdenavel ordem={ordem} campo="nome" className={thCls}>Nome</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="cpf" className={thCls}>CPF</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="celular" className={thCls}>Celular</ThOrdenavel>
                  <th className={thCls}>Telefone</th>
                  <ThOrdenavel ordem={ordem} campo="email" className={thCls}>E-mail</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="id" className={thIdCls}>Id</ThOrdenavel>
                  <th className={thAcoesCls}>Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {prepostos.map((p) => (
                  <tr key={p.id} className={trRowCls}>
                    <td className={`${tdCls} font-medium text-gray-800 dark:text-white`}>{p.nome}</td>
                    <td className={`${tdCls} whitespace-nowrap`}>{p.cpf ? maskCpf(p.cpf) : "—"}</td>
                    <td className={`${tdCls} whitespace-nowrap`}>{p.celular ?? "—"}</td>
                    <td className={`${tdCls} whitespace-nowrap`}>{p.fone ?? "—"}</td>
                    <td className={tdCls}>{p.email ?? "—"}</td>
                    <td className={tdIdCls}><IdBadge id={p.id} /></td>
                    <td className={tdAcoesCls}>
                      <div className="flex items-center justify-center gap-1">
                        <button onClick={() => setJanela({ preposto: p })} className={iconBtnCls} title="Editar preposto" aria-label={`Editar preposto ${p.nome}`}><Pencil size={15} /></button>
                        {pode.canDelete && <button onClick={() => excluir(p)} className={iconBtnCls} title="Excluir preposto" aria-label={`Excluir preposto ${p.nome}`}><Trash2 size={15} /></button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {lista && <Pagination page={lista.pagination.page} totalPages={lista.pagination.totalPages} total={lista.pagination.total} pageSize={POR_PAGINA} onPageChange={setPagina} />}
          </div>
        )}
      </div>
    </div>
  );
}
