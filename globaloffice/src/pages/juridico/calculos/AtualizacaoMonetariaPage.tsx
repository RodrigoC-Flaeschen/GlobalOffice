/*
 * Atualização monetária (Jurídico › Cálculos), como na tela antiga:
 *   Parâmetros   cliente, processo, data da atualização, índice (do banco central), juros
 *                de mora, multa e honorários, com o que cada um incide e quando começa.
 *   Lançamentos  parcelas da dívida e despesas acessórias; "Qtd. parcelas" gera várias
 *                parcelas mensais de uma vez.
 *   Processar    abre o resultado (JanelaResultadoCalculo) com o quadro resumo.
 *   Salvar / Recuperar  guarda os parâmetros e lançamentos com um nome (referência).
 * As contas são feitas no servidor (backend/src/modules/juridico/calculos/atualizacao.ts).
 */
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { Calculator, FolderOpen, Plus, Save, Trash2, X } from "lucide-react";
import {
  labelCls, inputCls, selectCls, radioCls, iconBtnCls, formAlertCls, thCls, tdCls, thAcoesCls, tdAcoesCls,
  tableCardCls, trRowCls, modalBoxCls, modalHeaderCls, modalTitleCls, modalFooterCls, fmtDate,
} from "../../../styles/form";
import { api, getErrorMessage } from "../../../services/api";
import { Janela } from "../../../components/ui/Janela";
import { Botao } from "../../../components/ui/Botao";
import { MensagemCampo } from "../../../components/ui/MensagemCampo";
import { ListaVazia } from "../../../components/ui/ListaVazia";
import { useErrosCampos } from "../../../hooks/useErrosCampos";
import { CampoBusca, type OpcaoBusca } from "../../../components/juridico/CampoBusca";
import { EscolherProcesso } from "../../../components/juridico/EscolherProcesso";
import { carregarProcessoEscolhido, type ProcessoEscolhido } from "../../../components/juridico/processoEscolhido";
import { buscarPessoas, dados, hojeIso, mascaraValor, valorParaServidor } from "../processos/processos";
import { dinheiro } from "../financeiro/financeiro";
import { JanelaResultadoCalculo } from "./JanelaResultadoCalculo";
import {
  BASE_CALCULOS, gerarLancamentos, mesAno, percentualParaServidor, percentualParaTela,
  type CalculoNaLista, type CalculoSalvo, type IndiceDisponivel, type Lancamento, type ParametrosCalculo,
  type ResultadoCalculo, type TipoLancamento,
} from "./calculos";
import { usePermission } from "../../../hooks/usePermission";
import { DateInput } from "../../../components/ui/DateInput";

const PARAMETROS_INICIAIS = {
  dataAtualizacao: hojeIso(),
  indice: "",
  inicioCorrecao: "",
  jurosMes: "1",
  jurosSobre: "parcelas" as ParametrosCalculo["jurosSobre"],
  inicioJuros: "",
  multa: "",
  multaSobre: "corrigido" as ParametrosCalculo["multaSobre"],
  honorarios: "",
};
const PERCENTUAIS = [
  ["jurosMes", "Juros de mora (% ao mês)"],
  ["multa", "Multa (%)"],
  ["honorarios", "Honorários (%)"],
] as const;
const LANCAMENTO_VAZIO = { tipo: "parcela" as TipoLancamento, data: "", valor: "", titulo: "", qtd: "1" };
const radioRotuloCls = "flex items-center gap-1 text-xs text-gray-700 dark:text-gray-300 cursor-pointer";

function Radios<T extends string>({ nome, legenda, opcoes, valor, aoMudar }: {
  nome: string; legenda: string; opcoes: readonly (readonly [T, string])[]; valor: T; aoMudar: (v: T) => void;
}) {
  return (
    <fieldset className="flex flex-wrap items-end gap-x-3 gap-y-1 pb-1.5">
      <legend className={`${labelCls} mb-1`}>{legenda}</legend>
      {opcoes.map(([v, r]) => (
        <label key={v} className={radioRotuloCls}>
          <input type="radio" name={nome} className={radioCls} checked={valor === v} onChange={() => aoMudar(v)} />
          {r}
        </label>
      ))}
    </fieldset>
  );
}

export default function AtualizacaoMonetariaPage() {
  const campos = useErrosCampos();
  const [indices, setIndices] = useState<IndiceDisponivel[]>([]);
  const [p, setP] = useState(PARAMETROS_INICIAIS);
  const [cliente, setCliente] = useState<OpcaoBusca | null>(null);
  const [processo, setProcesso] = useState<ProcessoEscolhido | null>(null);
  const [lancamentos, setLancamentos] = useState<Lancamento[]>([]);
  const [novo, setNovo] = useState(LANCAMENTO_VAZIO);
  /** Cálculo salvo que está aberto (para "Atualizar" em vez de salvar outro). */
  const [aberto, setAberto] = useState<{ id: number; referencia: string } | null>(null);
  const [resultado, setResultado] = useState<ResultadoCalculo | null>(null);
  const [janela, setJanela] = useState<"salvar" | "recuperar" | null>(null);
  const [processando, setProcessando] = useState(false);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const mudar = <K extends keyof typeof p>(k: K, v: (typeof p)[K]) => { campos.limpar(k); setP((x) => ({ ...x, [k]: v })); };

  // Planilha de cálculo de um devedor (Cobranças › Cadastro de devedores): ?devedor=ID.
  const [params] = useSearchParams();
  const devedorId = params.get("devedor");
  useEffect(() => {
    if (!devedorId) return;
    api.get(`/v1/juridico/cobrancas/devedores/${devedorId}/planilha`)
      .then(async (r) => {
        const pl = dados<{ devedor: string; clienteId: number | null; cliente: string | null; processoId: number | null; lancamentos: Lancamento[] }>(r);
        setCliente(pl.clienteId ? { id: pl.clienteId, texto: pl.cliente ?? "" } : null);
        setProcesso(pl.processoId ? await carregarProcessoEscolhido(pl.processoId) : null);
        setLancamentos(pl.lancamentos);
        setAviso(`Parcelas da dívida de ${pl.devedor} carregadas. Escolha o índice e processe o cálculo.`);
      })
      .catch((e) => setErro(getErrorMessage(e)));
  }, [devedorId]);

  useEffect(() => {
    api.get(`${BASE_CALCULOS}/indices`)
      .then((r) => setIndices(dados<IndiceDisponivel[]>(r)))
      .catch((e) => setErro(getErrorMessage(e)));
  }, []);

  const escolherProcesso = (id: number | null) => {
    if (!id) { setProcesso(null); return; }
    carregarProcessoEscolhido(id).then(setProcesso).catch((e) => setErro(getErrorMessage(e)));
  };

  const incluir = () => {
    const valor = valorParaServidor(novo.valor);
    const qtd = Number(novo.qtd) || 1;
    if (!campos.validar({
      "lanc-data": !novo.data && "Informe a data.",
      "lanc-valor": !valor && "Informe o valor.",
      "lanc-qtd": (qtd < 1 || qtd > 360) && "De 1 a 360 parcelas.",
    })) return;
    const gerados = gerarLancamentos({ data: novo.data, valor: valor!, titulo: novo.titulo.trim() || null, tipo: novo.tipo }, qtd);
    setLancamentos((l) => [...l, ...gerados].sort((a, b) => a.data.localeCompare(b.data)));
    campos.limpar("lancamentos");
    setNovo({ ...LANCAMENTO_VAZIO, tipo: novo.tipo });
  };

  /** Confere a tela e monta o corpo para o servidor (null: há erro marcado). */
  const parametros = () => {
    const pct = Object.fromEntries(PERCENTUAIS.map(([k]) => [k, percentualParaServidor(p[k])])) as Record<(typeof PERCENTUAIS)[number][0], number | null>;
    const invalido = (v: number | null) => v !== null && (Number.isNaN(v) || v < 0 || v > 100) && "Informe um percentual de 0 a 100.";
    if (!campos.validar({
      dataAtualizacao: !p.dataAtualizacao && "Informe a data da atualização.",
      jurosMes: invalido(pct.jurosMes),
      multa: invalido(pct.multa),
      honorarios: invalido(pct.honorarios),
      lancamentos: !lancamentos.length && "Inclua ao menos uma parcela ou despesa.",
    })) return null;
    return {
      ...p,
      ...pct,
      indice: p.indice || null,
      inicioCorrecao: p.inicioCorrecao || null,
      inicioJuros: p.inicioJuros || null,
      clienteId: cliente ? Number(cliente.id) : null,
      processoId: processo?.id ?? null,
      lancamentos,
    };
  };

  const processar = async () => {
    const corpo = parametros();
    if (!corpo) return;
    setProcessando(true);
    setErro("");
    try {
      setResultado(dados<ResultadoCalculo>(await api.post(`${BASE_CALCULOS}/processar`, corpo)));
    } catch (e) {
      setErro(getErrorMessage(e));
    } finally {
      setProcessando(false);
    }
  };

  const recuperar = async (id: number) => {
    const c = dados<CalculoSalvo>(await api.get(`${BASE_CALCULOS}/${id}`));
    setP({
      dataAtualizacao: c.dataAtualizacao ?? hojeIso(),
      indice: c.indice ?? "",
      inicioCorrecao: c.inicioCorrecao ?? "",
      jurosMes: percentualParaTela(c.jurosMes),
      jurosSobre: c.jurosSobre ?? "parcelas",
      inicioJuros: c.inicioJuros ?? "",
      multa: percentualParaTela(c.multa),
      multaSobre: c.multaSobre ?? "corrigido",
      honorarios: percentualParaTela(c.honorarios),
    });
    setCliente(c.clienteId ? { id: c.clienteId, texto: c.cabecalho.cliente ?? "" } : null);
    setProcesso(c.processoId ? await carregarProcessoEscolhido(c.processoId) : null);
    setLancamentos(c.lancamentos);
    setAberto({ id: c.id, referencia: c.referencia });
    campos.limparTodos();
    setJanela(null);
    setAviso(`Cálculo "${c.referencia}" recuperado.`);
  };

  const novoCalculo = () => {
    setP({ ...PARAMETROS_INICIAIS, dataAtualizacao: hojeIso() });
    setCliente(null);
    setProcesso(null);
    setLancamentos([]);
    setNovo(LANCAMENTO_VAZIO);
    setAberto(null);
    setErro("");
    setAviso("");
    campos.limparTodos();
  };

  const abrirSalvar = () => { if (parametros()) setJanela("salvar"); };
  const pode = usePermission("atualizacao-monetaria");
  const total = lancamentos.reduce((s, l) => s + l.valor, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">Atualização Monetária</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {aberto ? <>Cálculo salvo: <strong className="text-gray-700 dark:text-gray-200">{aberto.referencia}</strong></> : "Corrige parcelas e despesas pelo índice escolhido e soma juros, multa e honorários."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {aberto && <Botao variante="discreto" icone={<X size={15} />} onClick={novoCalculo}>Novo cálculo</Botao>}
          <Botao variante="secundario" icone={<FolderOpen size={15} />} onClick={() => setJanela("recuperar")}>Recuperar cálculos anteriores</Botao>
          {(pode.canCreate || pode.canEdit) && <Botao variante="secundario" icone={<Save size={15} />} onClick={abrirSalvar}>Salvar parâmetros do cálculo</Botao>}
        </div>
      </div>

      {erro && <div role="alert" className={formAlertCls}>{erro}</div>}
      {aviso && !erro && <p role="status" className="text-sm text-green-700 dark:text-green-400">{aviso}</p>}

      <section aria-labelledby="calc-parametros" className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 p-4 space-y-3">
        <h2 id="calc-parametros" className="text-sm font-semibold text-gray-800 dark:text-white">Parâmetros de correção</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="lg:col-span-2">
            <CampoBusca id="calc-cliente" rotulo="Cliente" valor={cliente} aoEscolher={setCliente} buscar={buscarPessoas} />
          </div>
          <div className="lg:col-span-2">
            <EscolherProcesso id="calc-processo" processo={processo} aoEscolher={escolherProcesso} mostrarPartes={false} />
          </div>
          <div>
            <label htmlFor="calc-dataAtualizacao" className={labelCls}>Atualização para o dia</label>
            <DateInput id="calc-dataAtualizacao" value={p.dataAtualizacao} onChange={(e) => mudar("dataAtualizacao", e.target.value)}
              {...campos.props("dataAtualizacao")} className={campos.cls("dataAtualizacao", inputCls)} />
            <MensagemCampo campos={campos} nome="dataAtualizacao" />
          </div>
          <div>
            <label htmlFor="calc-indice" className={labelCls}>Índice de correção</label>
            <select id="calc-indice" value={p.indice} onChange={(e) => mudar("indice", e.target.value)} className={selectCls}>
              <option value="">Sem correção</option>
              {indices.map((i) => <option key={i.indice} value={i.indice}>{i.indice} (até {mesAno(i.ultimoMes)})</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="calc-inicioCorrecao" className={labelCls}>Início da correção</label>
            <DateInput id="calc-inicioCorrecao" value={p.inicioCorrecao} onChange={(e) => mudar("inicioCorrecao", e.target.value)} className={inputCls}
              title="Vazio: corrige desde a data de cada parcela" />
          </div>
          <div>
            <label htmlFor="calc-inicioJuros" className={labelCls}>Início dos juros</label>
            <DateInput id="calc-inicioJuros" value={p.inicioJuros} onChange={(e) => mudar("inicioJuros", e.target.value)} className={inputCls}
              title="Vazio: juros desde a data de cada parcela" />
          </div>
          {PERCENTUAIS.map(([k, rotulo]) => (
            <div key={k}>
              <label htmlFor={`calc-${k}`} className={labelCls}>{rotulo}</label>
              <input id={`calc-${k}`} inputMode="decimal" value={p[k]} onChange={(e) => mudar(k, e.target.value.replace(/[^\d,.]/g, ""))}
                {...campos.props(k)} className={campos.cls(k, inputCls)} placeholder="0" />
              <MensagemCampo campos={campos} nome={k} />
            </div>
          ))}
          <div />
          <div className="lg:col-span-2">
            <Radios nome="calc-jurosSobre" legenda="Juros incidente sobre" valor={p.jurosSobre} aoMudar={(v) => mudar("jurosSobre", v)}
              opcoes={[["parcelas", "Parcelas"], ["parcelas-despesas", "Parcelas + despesas acessórias"]] as const} />
          </div>
          <div className="lg:col-span-2">
            <Radios nome="calc-multaSobre" legenda="Multa incidente sobre" valor={p.multaSobre} aoMudar={(v) => mudar("multaSobre", v)}
              opcoes={[["corrigido", "Total corrigido"], ["corrigido-juros", "Total corrigido + juros"]] as const} />
          </div>
        </div>
      </section>

      <section aria-labelledby="calc-lancamentos" className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 p-4 space-y-3">
        <h2 id="calc-lancamentos" className="text-sm font-semibold text-gray-800 dark:text-white">Lançamento das parcelas</h2>
        <Radios nome="calc-tipo" legenda="Atualização de" valor={novo.tipo} aoMudar={(v) => setNovo((n) => ({ ...n, tipo: v }))}
          opcoes={[["parcela", "Parcelas da dívida"], ["despesa", "Despesas acessórias adicionais"]] as const} />
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-3 items-start">
          <div>
            <label htmlFor="calc-lanc-data" className={labelCls}>Data</label>
            <DateInput id="calc-lanc-data" value={novo.data} onChange={(e) => { campos.limpar("lanc-data"); setNovo((n) => ({ ...n, data: e.target.value })); }}
              {...campos.props("lanc-data")} className={campos.cls("lanc-data", inputCls)} />
            <MensagemCampo campos={campos} nome="lanc-data" />
          </div>
          <div>
            <label htmlFor="calc-lanc-valor" className={labelCls}>Valor</label>
            <input id="calc-lanc-valor" inputMode="numeric" value={novo.valor} placeholder="0,00"
              onChange={(e) => { campos.limpar("lanc-valor"); setNovo((n) => ({ ...n, valor: mascaraValor(e.target.value) })); }}
              {...campos.props("lanc-valor")} className={campos.cls("lanc-valor", `${inputCls} text-right`)} />
            <MensagemCampo campos={campos} nome="lanc-valor" />
          </div>
          <div className="col-span-2">
            <label htmlFor="calc-lanc-titulo" className={labelCls}>Título</label>
            <input id="calc-lanc-titulo" maxLength={110} value={novo.titulo} onChange={(e) => setNovo((n) => ({ ...n, titulo: e.target.value }))} className={inputCls}
              placeholder="Ex.: Aluguel, Custas iniciais" />
          </div>
          <div>
            <label htmlFor="calc-lanc-qtd" className={labelCls}>Qtd. parcelas</label>
            <input id="calc-lanc-qtd" type="number" min={1} max={360} value={novo.qtd}
              onChange={(e) => { campos.limpar("lanc-qtd"); setNovo((n) => ({ ...n, qtd: e.target.value })); }}
              {...campos.props("lanc-qtd")} className={campos.cls("lanc-qtd", inputCls)} title="Gera uma parcela por mês a partir da data" />
            <MensagemCampo campos={campos} nome="lanc-qtd" />
          </div>
          <div className="flex gap-2 lg:pt-5">
            <Botao icone={<Plus size={15} />} onClick={incluir}>Incluir</Botao>
          </div>
        </div>

        <div className={tableCardCls}>
          <div className="overflow-x-auto">
            <table className="w-full">
              <caption className="sr-only">Parcelas e despesas do cálculo</caption>
              <thead className="bg-gray-50 dark:bg-gray-700/50">
                <tr>
                  <th className={thCls}>Data</th>
                  <th className={`${thCls} text-right`}>Valor</th>
                  <th className={`${thCls} w-full`}>Título</th>
                  <th className={thCls} title="Parcela ou despesa">P/D</th>
                  <th className={thAcoesCls}>Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {lancamentos.length === 0 ? (
                  <ListaVazia comoLinha colunas={5} compacto titulo="Nenhuma parcela incluída"
                    descricao="Informe a data e o valor acima e clique em Incluir." />
                ) : lancamentos.map((l, i) => (
                  <tr key={`${l.data}-${i}`} className={trRowCls}>
                    <td className={tdCls}>{fmtDate(l.data)}</td>
                    <td className={`${tdCls} text-right tabular-nums`}>{dinheiro(l.valor)}</td>
                    <td className={tdCls}>{l.titulo ?? "—"}</td>
                    <td className={tdCls}>{l.tipo === "parcela" ? "Parcela" : "Despesa"}</td>
                    <td className={tdAcoesCls}>
                      <button type="button" className={iconBtnCls} aria-label={`Excluir ${l.titulo ?? "lançamento"} de ${fmtDate(l.data)}`}
                        onClick={() => setLancamentos((x) => x.filter((_, j) => j !== i))}>
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <MensagemCampo campos={campos} nome="lancamentos" />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {lancamentos.length} {lancamentos.length === 1 ? "lançamento" : "lançamentos"} · {dinheiro(total)}
          </p>
          <div className="flex gap-2">
            {lancamentos.length > 0 && <Botao variante="discreto" onClick={() => setLancamentos([])}>Limpar lançamentos</Botao>}
            <Botao icone={<Calculator size={15} />} onClick={processar} disabled={processando}>
              {processando ? "Processando…" : "Processar cálculo"}
            </Botao>
          </div>
        </div>
      </section>

      {resultado && <JanelaResultadoCalculo resultado={resultado} aoFechar={() => setResultado(null)} />}
      {janela === "salvar" && (
        <JanelaSalvar aberto={aberto} corpo={parametros} aoFechar={() => setJanela(null)}
          aoSalvar={(c) => { setAberto(c); setJanela(null); setAviso(`Cálculo "${c.referencia}" salvo.`); }} />
      )}
      {janela === "recuperar" && <JanelaRecuperar aoFechar={() => setJanela(null)} aoEscolher={recuperar} />}
    </div>
  );
}

function JanelaSalvar({ aberto, corpo, aoFechar, aoSalvar }: {
  aberto: { id: number; referencia: string } | null;
  corpo: () => object | null;
  aoFechar: () => void;
  aoSalvar: (c: { id: number; referencia: string }) => void;
}) {
  const pode = usePermission("atualizacao-monetaria");
  const campos = useErrosCampos();
  const [referencia, setReferencia] = useState(aberto?.referencia ?? "");
  const [gravando, setGravando] = useState(false);
  const [erro, setErro] = useState("");

  const salvar = async (comoNovo: boolean) => {
    const c = corpo();
    if (!c || !campos.validar({ referencia: !referencia.trim() && "Informe a referência do cálculo." })) return;
    setGravando(true);
    setErro("");
    try {
      const dadosSalvos = { ...c, referencia: referencia.trim() };
      const r = aberto && !comoNovo
        ? await api.put(`${BASE_CALCULOS}/${aberto.id}`, dadosSalvos)
        : await api.post(BASE_CALCULOS, dadosSalvos);
      const s = dados<CalculoSalvo>(r);
      aoSalvar({ id: s.id, referencia: s.referencia });
    } catch (e) {
      setErro(getErrorMessage(e));
    } finally {
      setGravando(false);
    }
  };

  return (
    <Janela aoFechar={aoFechar}>
      <div className={`${modalBoxCls} !max-w-md`}>
        <div className={modalHeaderCls}>
          <h2 className={modalTitleCls}>Salvar parâmetros do cálculo</h2>
          <button type="button" onClick={aoFechar} className={iconBtnCls} aria-label="Fechar"><X size={18} /></button>
        </div>
        <div className="px-6 py-4 space-y-3">
          {erro && <div role="alert" className={formAlertCls}>{erro}</div>}
          <div>
            <label htmlFor="calc-referencia" className={labelCls}>Referência</label>
            <input id="calc-referencia" maxLength={120} value={referencia} onChange={(e) => { campos.limpar("referencia"); setReferencia(e.target.value); }}
              {...campos.props("referencia")} className={campos.cls("referencia", inputCls)} placeholder="Ex.: Cobrança aluguel - João" />
            <MensagemCampo campos={campos} nome="referencia" />
          </div>
          <p className="text-xs text-gray-500 dark:text-gray-400">Guarda os parâmetros e os lançamentos para recuperar depois.</p>
        </div>
        <div className={modalFooterCls}>
          <Botao variante="secundario" onClick={aoFechar}>Cancelar</Botao>
          {aberto && pode.canCreate && <Botao variante="secundario" onClick={() => salvar(true)} disabled={gravando}>Salvar como novo</Botao>}
          {(aberto ? pode.canEdit : pode.canCreate) && <Botao icone={<Save size={15} />} onClick={() => salvar(false)} disabled={gravando}>{aberto ? "Atualizar" : "Salvar"}</Botao>}
        </div>
      </div>
    </Janela>
  );
}

function JanelaRecuperar({ aoFechar, aoEscolher }: { aoFechar: () => void; aoEscolher: (id: number) => Promise<void> }) {
  const pode = usePermission("atualizacao-monetaria");
  const [lista, setLista] = useState<CalculoNaLista[] | null>(null);
  const [excluir, setExcluir] = useState<number | null>(null);
  const [erro, setErro] = useState("");
  const carregar = () =>
    api.get(BASE_CALCULOS).then((r) => setLista(dados<CalculoNaLista[]>(r))).catch((e) => setErro(getErrorMessage(e)));
  useEffect(() => { carregar(); }, []);

  const remover = async (id: number) => {
    try {
      await api.delete(`${BASE_CALCULOS}/${id}`);
      setExcluir(null);
      await carregar();
    } catch (e) {
      setErro(getErrorMessage(e));
    }
  };

  return (
    <Janela aoFechar={aoFechar}>
      <div className={modalBoxCls}>
        <div className={modalHeaderCls}>
          <h2 className={modalTitleCls}>Recuperar cálculos anteriores</h2>
          <button type="button" onClick={aoFechar} className={iconBtnCls} aria-label="Fechar"><X size={18} /></button>
        </div>
        <div className="px-6 py-4 space-y-3">
          {erro && <div role="alert" className={formAlertCls}>{erro}</div>}
          {!lista ? (
            <p className="py-6 text-center text-sm text-gray-500 dark:text-gray-400">Carregando…</p>
          ) : (
            <div className={tableCardCls}>
              <div className="overflow-x-auto max-h-[60vh]">
                <table className="w-full">
                  <thead className="bg-gray-50 dark:bg-gray-700/50">
                    <tr>
                      <th className={thCls}>Referência</th>
                      <th className={thCls}>Cliente / processo</th>
                      <th className={thCls}>Salvo em</th>
                      <th className={thAcoesCls}>Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                    {lista.length === 0 ? (
                      <ListaVazia comoLinha colunas={4} compacto titulo="Nenhum cálculo salvo"
                        descricao='Use "Salvar parâmetros do cálculo" para guardar um cálculo.' />
                    ) : lista.map((c) => (
                      <tr key={c.id} className={trRowCls}>
                        <td className={`${tdCls} !whitespace-normal font-medium text-gray-800 dark:text-gray-100`}>{c.referencia}</td>
                        <td className={`${tdCls} !whitespace-normal`}>{[c.cliente, c.processo].filter(Boolean).join(" · ") || "—"}</td>
                        <td className={tdCls}>{fmtDate(c.atualizadoEm.slice(0, 10))}</td>
                        <td className={tdAcoesCls}>
                          {excluir === c.id ? (
                            <span className="flex items-center justify-end gap-1 text-xs">
                              Excluir?
                              <Botao variante="perigo" className="!px-2 !py-1 text-xs" onClick={() => remover(c.id)}>Sim</Botao>
                              <Botao variante="secundario" className="!px-2 !py-1 text-xs" onClick={() => setExcluir(null)}>Não</Botao>
                            </span>
                          ) : (
                            <span className="flex justify-end gap-1">
                              <button type="button" className={iconBtnCls} aria-label={`Recuperar ${c.referencia}`} title="Recuperar"
                                onClick={() => aoEscolher(c.id).catch((e) => setErro(getErrorMessage(e)))}>
                                <FolderOpen size={15} />
                              </button>
                              {pode.canDelete && <button type="button" className={iconBtnCls} aria-label={`Excluir ${c.referencia}`} title="Excluir" onClick={() => setExcluir(c.id)}>
                                <Trash2 size={15} />
                              </button>}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
        <div className={modalFooterCls}>
          <Botao variante="secundario" onClick={aoFechar}>Fechar</Botao>
        </div>
      </div>
    </Janela>
  );
}
