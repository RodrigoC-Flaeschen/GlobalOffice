/*
 * ConsultaPontoPage — Controle de Ponto > Consulta.
 * Duas visões do período: as batidas registradas e a folha de ponto (um dia por linha,
 * com horas trabalhadas, abonadas, previstas e saldo). Cada usuário vê o próprio ponto;
 * quem tem acesso a Ajustes e Abonos escolhe o usuário. Rota: /administrativo/ponto/consulta.
 */
import { useCallback, useEffect, useState } from "react";
import { isAxiosError } from "axios";
import { Printer } from "lucide-react";
import { checkLabelCls, labelCls, radioCls, selectCls, tableCardCls, tdCls, thCls, trRowCls } from "../../../styles/form";
import { api, getErrorMessage } from "../../../services/api";
import { useAuth } from "../../../hooks/useAuth";
import { useEstadoNaUrl } from "../../../hooks/useEstadoNaUrl";
import { DateInput } from "../../../components/ui/DateInput";
import { Botao } from "../../../components/ui/Botao";
import { EsqueletoTabela } from "../../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../../components/ui/ErroCarregamento";
import { ListaVazia } from "../../../components/ui/ListaVazia";
import { cn } from "../../../utils";
import {
  DIAS_SEMANA,
  SITUACOES,
  carregarUsuarios,
  corpo,
  dataBr,
  formatarMinutos,
  hojeIso,
  inicioDoMesIso,
  type Batida,
  type Folha,
  type Usuario,
} from "./comum";

const corSaldo = (min: number) => (min < 0 ? "text-red-600" : min > 0 ? "text-green-700 dark:text-green-400" : "");

export default function ConsultaPontoPage() {
  const { user } = useAuth();
  const [de, setDe] = useEstadoNaUrl<string>("de", inicioDoMesIso());
  const [ate, setAte] = useEstadoNaUrl<string>("ate", hojeIso());
  const [userId, setUserId] = useEstadoNaUrl<string>("usuario", "");
  const [visao, setVisao] = useEstadoNaUrl<"folha" | "registros">("visao", "folha");

  const [verTodos, setVerTodos] = useState(false);
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [batidas, setBatidas] = useState<Batida[]>([]);
  const [folha, setFolha] = useState<Folha | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erroCarga, setErroCarga] = useState(false);
  /** Período inválido (ex.: mais de 62 dias): a API explica, e a tela mostra a explicação. */
  const [aviso, setAviso] = useState("");

  useEffect(() => {
    api.get("/v1/ponto/acesso")
      .then((res) => {
        const pode = corpo<{ verTodos: boolean }>(res)?.verTodos === true;
        setVerTodos(pode);
        if (pode) carregarUsuarios().then(setUsuarios).catch(() => setUsuarios([]));
      })
      .catch(() => setVerTodos(false));
  }, []);

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErroCarga(false);
    setAviso("");
    const params = { de, ate, userId: userId || undefined };
    try {
      if (visao === "folha") setFolha(corpo<Folha>(await api.get("/v1/ponto/folha", { params })));
      else setBatidas(corpo<Batida[]>(await api.get("/v1/ponto/registros", { params })) ?? []);
    } catch (err) {
      if (isAxiosError(err) && err.response?.status === 400) setAviso(getErrorMessage(err));
      else setErroCarga(true);
    } finally {
      setCarregando(false);
    }
  }, [de, ate, userId, visao]);

  useEffect(() => { void carregar(); }, [carregar]);

  const nome = folha?.usuario.nome ?? usuarios.find((u) => u.id === userId)?.nome ?? user?.name ?? "";
  const colunas = visao === "folha" ? 7 : 5;

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-gray-800 dark:text-white">Consulta de Ponto</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            As batidas e a folha de ponto do período{nome ? ` — ${nome}` : ""}.
          </p>
        </div>
        <Botao variante="secundario" className="print:hidden" icone={<Printer size={15} />} onClick={() => window.print()}>Imprimir</Botao>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4 print:hidden">
        <div className="flex flex-wrap items-end gap-4">
          <div>
            <label htmlFor="ponto-de" className={`${labelCls} block mb-1`}>Período de</label>
            <DateInput id="ponto-de" value={de} onChange={(e) => setDe(e.target.value)} />
          </div>
          <div>
            <label htmlFor="ponto-ate" className={`${labelCls} block mb-1`}>Até</label>
            <DateInput id="ponto-ate" value={ate} onChange={(e) => setAte(e.target.value)} />
          </div>
          {verTodos && (
            <div className="w-64">
              <label htmlFor="ponto-usuario" className={`${labelCls} block mb-1`}>Usuário</label>
              <select id="ponto-usuario" value={userId} onChange={(e) => setUserId(e.target.value)} className={selectCls}>
                <option value="">O meu ponto</option>
                {usuarios.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
              </select>
            </div>
          )}
          <fieldset className="pb-1.5">
            <legend className={`${labelCls} block mb-1`}>Mostrar</legend>
            <div className="flex gap-4">
              {([["folha", "Folha de ponto"], ["registros", "Batidas registradas"]] as const).map(([v, rotulo]) => (
                <label key={v} className={checkLabelCls}>
                  <input type="radio" name="ponto-visao" checked={visao === v} onChange={() => setVisao(v)} className={radioCls} />
                  {rotulo}
                </label>
              ))}
            </div>
          </fieldset>
        </div>
      </div>

      {visao === "folha" && folha && !carregando && !erroCarga && !aviso && !folha.gradeConfigurada && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-800 dark:border-amber-700 dark:bg-amber-900/30 dark:text-amber-200">
          Este usuário não tem grade de horários. A folha mostra as horas trabalhadas, mas sem o previsto e o saldo.
          A grade é escolhida no cadastro de usuários.
        </p>
      )}

      <div className={tableCardCls}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-gray-200 dark:border-white/10">
              {visao === "folha" ? (
                <tr>
                  <th className={thCls}>Dia</th>
                  <th className={thCls}>Batidas</th>
                  <th className={thCls}>Abonos</th>
                  <th className={cn(thCls, "text-right")}>Trabalhado</th>
                  <th className={cn(thCls, "text-right")}>Abonado</th>
                  <th className={cn(thCls, "text-right")}>Previsto</th>
                  <th className={cn(thCls, "text-right")}>Saldo</th>
                </tr>
              ) : (
                <tr>
                  <th className={thCls}>Data</th>
                  <th className={cn(thCls, "text-right")}>Hora</th>
                  <th className={thCls}>Situação</th>
                  <th className={thCls}>Origem</th>
                  <th className={thCls}>Observação</th>
                </tr>
              )}
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {carregando ? (
                <EsqueletoTabela comoLinhas colunas={colunas} />
              ) : erroCarga ? (
                <ErroCarregamento comoLinha colunas={colunas} oQue="o ponto" aoTentarDeNovo={carregar} />
              ) : aviso ? (
                <ListaVazia comoLinha colunas={colunas} titulo={aviso} descricao="Ajuste as datas do período." />
              ) : visao === "folha" ? (
                folha?.dias.map((d) => (
                  <tr key={d.data} className={cn(trRowCls, (d.feriado || d.diaSemana === 0 || d.diaSemana === 6) && "bg-gray-50 dark:bg-gray-900/40")}>
                    <td className={cn(tdCls, "tabular-nums whitespace-nowrap")}>
                      {dataBr(d.data)} <span className="text-gray-500">{DIAS_SEMANA[d.diaSemana]}</span>
                      {d.feriado && <span className="ml-1 text-2xs text-gray-500">(feriado)</span>}
                    </td>
                    <td className={cn(tdCls, "tabular-nums")}>
                      {d.pares.length === 0 ? "—" : d.pares.map((p) => `${p.entrada}–${p.saida ?? "?"}`).join("  ")}
                      {d.incompleto && <span className="ml-2 text-2xs text-amber-700">falta batida</span>}
                    </td>
                    <td className={tdCls}>{d.abonos.map((a) => `${a.turno}º turno: ${a.tipoAbono}`).join("; ") || "—"}</td>
                    <td className={cn(tdCls, "text-right tabular-nums")}>{formatarMinutos(d.trabalhado)}</td>
                    <td className={cn(tdCls, "text-right tabular-nums")}>{d.abonado ? formatarMinutos(d.abonado) : "—"}</td>
                    <td className={cn(tdCls, "text-right tabular-nums")}>{formatarMinutos(d.previsto)}</td>
                    <td className={cn(tdCls, "text-right tabular-nums font-medium", corSaldo(d.saldo))}>{formatarMinutos(d.saldo)}</td>
                  </tr>
                ))
              ) : batidas.length === 0 ? (
                <ListaVazia comoLinha colunas={colunas} titulo="Nenhuma batida no período" descricao='O ponto é registrado pelo botão "Registrar ponto", no alto da tela.' />
              ) : (
                batidas.map((b) => (
                  <tr key={b.id} className={trRowCls}>
                    <td className={cn(tdCls, "tabular-nums")}>{dataBr(b.data)}</td>
                    <td className={cn(tdCls, "text-right tabular-nums")}>{b.hora}</td>
                    <td className={cn(tdCls, b.situacao === "recusada" && "text-red-600", b.situacao === "pendente" && "text-amber-700")}>{SITUACOES[b.situacao]}</td>
                    <td className={tdCls}>{b.origem === "ajuste" ? `Ajuste${b.alteradoPor ? ` por ${b.alteradoPor}` : ""}` : "Registro"}</td>
                    <td className={tdCls}>{b.motivo ?? "—"}</td>
                  </tr>
                ))
              )}
            </tbody>
            {visao === "folha" && folha && !carregando && !erroCarga && !aviso && (
              <tfoot className="border-t-2 border-gray-200 dark:border-gray-600 font-semibold">
                <tr>
                  <td className={tdCls} colSpan={3}>Totais do período</td>
                  <td className={cn(tdCls, "text-right tabular-nums")}>{formatarMinutos(folha.totais.trabalhado)}</td>
                  <td className={cn(tdCls, "text-right tabular-nums")}>{formatarMinutos(folha.totais.abonado)}</td>
                  <td className={cn(tdCls, "text-right tabular-nums")}>{formatarMinutos(folha.totais.previsto)}</td>
                  <td className={cn(tdCls, "text-right tabular-nums", corSaldo(folha.totais.saldo))}>{formatarMinutos(folha.totais.saldo)}</td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
}
