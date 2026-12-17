/*
 * ControleAcessoPage — Configurações > Controle de Acesso.
 * Quem entrou no sistema e quando: listagem dos acessos ou resumo por usuário no período.
 * Rota: /administrativo/controladoria/acesso. Cada login gera um registro (acessos_usuarios).
 */

import { useCallback, useEffect, useState } from "react";
import {
  labelCls,
  selectCls,
  thCls,
  tdCls,
  trRowCls,
  tableCardCls,
  checkLabelCls,
  checkboxCls,
  radioCls,
} from "../../styles/form";
import { api } from "../../services/api";
import { Pagination } from "../../components/common/Pagination";
import { DateInput } from "../../components/ui/DateInput";
import { Botao } from "../../components/ui/Botao";
import { EsqueletoTabela } from "../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../components/ui/ErroCarregamento";
import { ListaVazia } from "../../components/ui/ListaVazia";
import { useEstadoNaUrl } from "../../hooks/useEstadoNaUrl";
import { formatarDataHora } from "../../utils/formatar";
import { cn } from "../../utils";

interface Acesso {
  id: number;
  dataHora: string;
  usuario: string;
  clienteVinculado: string | null;
}

interface ResumoUsuario {
  userId: string;
  usuario: string;
  clienteVinculado: string | null;
  acessos: number;
  primeiro: string;
  ultimo: string;
}

interface Usuario { id: string; nome: string }

const POR_PAGINA = 25;

const hoje = () => new Date().toISOString().slice(0, 10);
const inicioDoMes = () => hoje().slice(0, 8) + "01";

export default function ControleAcessoPage() {
  const [de, setDe] = useEstadoNaUrl<string>("de", inicioDoMes());
  const [ate, setAte] = useEstadoNaUrl<string>("ate", hoje());
  const [userId, setUserId] = useEstadoNaUrl<string>("usuario", "");
  const [somenteVinculados, setSomenteVinculados] = useEstadoNaUrl<boolean>("vinculados", false);
  const [visao, setVisao] = useEstadoNaUrl<"listagem" | "resumo">("visao", "listagem");
  const [pagina, setPagina] = useEstadoNaUrl<number>("pagina", 1);

  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [acessos, setAcessos] = useState<Acesso[]>([]);
  const [resumo, setResumo] = useState<ResumoUsuario[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPaginas, setTotalPaginas] = useState(1);
  const [carregando, setCarregando] = useState(true);
  const [erroCarga, setErroCarga] = useState(false);

  useEffect(() => {
    api.get("/v1/users", { params: { limit: 100 } })
      .then((res) => {
        // A API devolve { success, data: { data: [...], pagination } }
        const corpo = res.data?.data ?? res.data;
        const lista: Usuario[] = Array.isArray(corpo) ? corpo : corpo?.data ?? [];
        setUsuarios([...lista].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")));
      })
      .catch(() => setUsuarios([]));
  }, []);

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErroCarga(false);
    try {
      const res = await api.get("/v1/users/acessos", {
        params: {
          de: de || undefined,
          ate: ate || undefined,
          userId: userId || undefined,
          somenteVinculados: somenteVinculados || undefined,
          page: pagina,
          limit: POR_PAGINA,
        },
      });
      const corpo = res.data?.data ?? res.data;
      setAcessos(corpo?.data ?? []);
      setResumo(corpo?.resumo ?? []);
      setTotal(corpo?.pagination?.total ?? 0);
      setTotalPaginas(Math.max(1, corpo?.pagination?.totalPages ?? 1));
    } catch {
      setErroCarga(true);
    } finally {
      setCarregando(false);
    }
  }, [de, ate, userId, somenteVinculados, pagina]);

  useEffect(() => { void carregar(); }, [carregar]);

  const filtrar = <T,>(setter: (v: T) => void) => (v: T) => { setter(v); setPagina(1); };
  const limparFiltros = () => { setDe(inicioDoMes()); setAte(hoje()); setUserId(""); setSomenteVinculados(false); setPagina(1); };
  const filtroAtivo = !!userId || somenteVinculados;

  const colunas = visao === "listagem" ? 3 : 5;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold text-gray-800 dark:text-white">Controle de Acesso</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
          Quem entrou no sistema e quando. Cada login fica registrado.
        </p>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4">
        <div className="flex flex-wrap items-end gap-4">
          <div>
            <label htmlFor="controle-acesso-de" className={`${labelCls} block mb-1`}>Período de</label>
            <DateInput id="controle-acesso-de" value={de} onChange={(e) => filtrar(setDe)(e.target.value)} />
          </div>
          <div>
            <label htmlFor="controle-acesso-ate" className={`${labelCls} block mb-1`}>Até</label>
            <DateInput id="controle-acesso-ate" value={ate} onChange={(e) => filtrar(setAte)(e.target.value)} />
          </div>
          <div className="w-64">
            <label htmlFor="controle-acesso-usuario" className={`${labelCls} block mb-1`}>Usuário</label>
            <select id="controle-acesso-usuario" value={userId} onChange={(e) => filtrar(setUserId)(e.target.value)} className={selectCls}>
              <option value="">Todos os usuários</option>
              {usuarios.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
            </select>
          </div>
          <label className={cn(checkLabelCls, "pb-2")}>
            <input type="checkbox" checked={somenteVinculados} onChange={(e) => filtrar(setSomenteVinculados)(e.target.checked)} className={checkboxCls} />
            Somente os vinculados a clientes
          </label>
          <fieldset className="pb-1.5">
            <legend className={`${labelCls} block mb-1`}>Mostrar</legend>
            <div className="flex gap-4">
              {([["listagem", "Listagem dos acessos"], ["resumo", "Resumo por usuário"]] as const).map(([v, rotulo]) => (
                <label key={v} className={checkLabelCls}>
                  <input type="radio" name="controle-acesso-visao" checked={visao === v} onChange={() => setVisao(v)} className={radioCls} />
                  {rotulo}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="ml-auto pb-0.5">
            <Botao variante="secundario" onClick={limparFiltros}>Limpar filtros</Botao>
          </div>
        </div>
      </div>

      <div className={tableCardCls}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-gray-200 dark:border-white/10">
              {visao === "listagem" ? (
                <tr>
                  <th className={thCls}>Usuário</th>
                  <th className={cn(thCls, "text-right")}>Data e hora do acesso</th>
                  <th className={thCls}>Cliente vinculado</th>
                </tr>
              ) : (
                <tr>
                  <th className={thCls}>Usuário</th>
                  <th className={thCls}>Cliente vinculado</th>
                  <th className={cn(thCls, "text-right")}>Acessos</th>
                  <th className={cn(thCls, "text-right")}>Primeiro</th>
                  <th className={cn(thCls, "text-right")}>Último</th>
                </tr>
              )}
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {carregando ? (
                <EsqueletoTabela comoLinhas colunas={colunas} />
              ) : erroCarga ? (
                <ErroCarregamento comoLinha colunas={colunas} oQue="os acessos" aoTentarDeNovo={carregar} />
              ) : total === 0 ? (
                <ListaVazia
                  comoLinha
                  colunas={colunas}
                  titulo="Nenhum acesso no período"
                  descricao="Os acessos passam a ser registrados a cada login."
                  filtro={filtroAtivo ? { aoLimpar: limparFiltros } : undefined}
                />
              ) : visao === "listagem" ? (
                acessos.map((a) => (
                  <tr key={a.id} className={trRowCls}>
                    <td className={tdCls}>{a.usuario}</td>
                    <td className={cn(tdCls, "text-right tabular-nums")}>{formatarDataHora(a.dataHora)}</td>
                    <td className={tdCls}>{a.clienteVinculado ?? "—"}</td>
                  </tr>
                ))
              ) : (
                resumo.map((r) => (
                  <tr key={r.userId} className={trRowCls}>
                    <td className={tdCls}>{r.usuario}</td>
                    <td className={tdCls}>{r.clienteVinculado ?? "—"}</td>
                    <td className={cn(tdCls, "text-right tabular-nums")}>{r.acessos}</td>
                    <td className={cn(tdCls, "text-right tabular-nums")}>{formatarDataHora(r.primeiro)}</td>
                    <td className={cn(tdCls, "text-right tabular-nums")}>{formatarDataHora(r.ultimo)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {visao === "listagem" && !carregando && !erroCarga && total > 0 && (
          <Pagination page={pagina} totalPages={totalPaginas} total={total} pageSize={POR_PAGINA} onPageChange={setPagina} />
        )}
      </div>
    </div>
  );
}
