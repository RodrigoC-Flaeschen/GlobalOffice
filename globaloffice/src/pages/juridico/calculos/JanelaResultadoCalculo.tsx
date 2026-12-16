/*
 * Resultado da atualização monetária: cabeçalho (cliente, processo, foro, autor, réu),
 * parcelas atualizadas e quadro resumo (Valores, Despesas acessórias, Totais).
 * "Imprimir" imprime só o resultado: uma cópia dele vai para fora do #root e o
 * restante da tela some na impressão (regra body.imprimindo em index.css).
 */
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, Printer, X } from "lucide-react";
import { iconBtnCls, modalHeaderCls, modalTitleCls, modalFooterCls, thCls, tdCls, fmtDate } from "../../../styles/form";
import { Janela } from "../../../components/ui/Janela";
import { Botao } from "../../../components/ui/Botao";
import { dinheiro } from "../financeiro/financeiro";
import { mesAno, type LinhaQuadro, type ResultadoCalculo } from "./calculos";

const LINHAS_QUADRO: [keyof LinhaQuadro, string][] = [
  ["principal", "Principal"],
  ["corrigido", "Principal corrigido"],
  ["juros", "Juros"],
  ["multa", "Multa"],
  ["honorarios", "Honorários"],
  ["total", "Total"],
];
const fator = (v: number) => v.toLocaleString("pt-BR", { minimumFractionDigits: 6, maximumFractionDigits: 6 });
const th = `${thCls} !py-2`;
const td = `${tdCls} !py-1.5 text-gray-700 dark:text-gray-300`;
const num = "text-right tabular-nums";

function Resultado({ r }: { r: ResultadoCalculo }) {
  const c = r.cabecalho;
  const dadosCabecalho = [
    ["Cliente", c.cliente],
    ["Processo", c.processo],
    ["Foro", c.foro],
    ["Autor", c.autor],
    ["Réu", c.reu],
  ] as const;
  return (
    <div className="space-y-4">
      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 text-sm">
        {dadosCabecalho.map(([k, v]) => (
          <div key={k} className="flex gap-2">
            <dt className="font-medium text-gray-500 dark:text-gray-400 w-16 shrink-0">{k}</dt>
            <dd className="text-gray-800 dark:text-gray-100">{v ?? "—"}</dd>
          </div>
        ))}
      </dl>
      <p className="text-sm text-gray-600 dark:text-gray-300">
        Atualizado para <strong>{fmtDate(r.dataAtualizacao)}</strong>
        {r.indice ? <> pelo índice <strong>{r.indice.nome}</strong> (publicado até {mesAno(r.indice.ultimoMes)})</> : " sem correção monetária"}.
      </p>
      {r.mesesSemIndice.length > 0 && (
        <p role="status" className="flex gap-2 items-start rounded-lg bg-amber-50 dark:bg-amber-900/30 text-amber-800 dark:text-amber-200 text-sm px-3 py-2">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden />
          <span>
            Sem índice publicado em {r.mesesSemIndice.map(mesAno).join(", ")}. Esses meses não foram corrigidos.
          </span>
        </p>
      )}
      <div className="overflow-x-auto rounded-xl border border-gray-100 dark:border-gray-700">
        <table className="w-full">
          <caption className="sr-only">Parcelas atualizadas</caption>
          <thead className="bg-gray-50 dark:bg-gray-700/50">
            <tr>
              <th className={th}>Data</th>
              <th className={th}>Título</th>
              <th className={th} title="Parcela ou despesa">P/D</th>
              <th className={`${th} ${num}`}>Valor</th>
              <th className={`${th} ${num}`}>Fator</th>
              <th className={`${th} ${num}`}>Corrigido</th>
              <th className={`${th} ${num}`}>Dias</th>
              <th className={`${th} ${num}`}>Juros</th>
              <th className={`${th} ${num}`}>Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
            {r.lancamentos.map((l, i) => (
              <tr key={i}>
                <td className={td}>{fmtDate(l.data)}</td>
                <td className={td}>{l.titulo ?? "—"}</td>
                <td className={td}>{l.tipo === "parcela" ? "P" : "D"}</td>
                <td className={`${td} ${num}`}>{dinheiro(l.valor)}</td>
                <td className={`${td} ${num}`}>{fator(l.fator)}</td>
                <td className={`${td} ${num}`}>{dinheiro(l.corrigido)}</td>
                <td className={`${td} ${num}`}>{l.diasJuros}</td>
                <td className={`${td} ${num}`}>{dinheiro(l.juros)}</td>
                <td className={`${td} ${num} font-medium text-gray-800 dark:text-gray-100`}>{dinheiro(l.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="overflow-x-auto rounded-xl border border-gray-100 dark:border-gray-700">
        <table className="w-full">
          <caption className="text-left px-3 pt-3 pb-1 text-sm font-semibold text-gray-800 dark:text-white">Quadro resumo</caption>
          <thead className="bg-gray-50 dark:bg-gray-700/50">
            <tr>
              <th className={th}><span className="sr-only">Item</span></th>
              <th className={`${th} ${num}`}>Valores</th>
              <th className={`${th} ${num}`}>Despesas acessórias</th>
              <th className={`${th} ${num}`}>Totais</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
            {LINHAS_QUADRO.map(([k, rotulo]) => {
              const forte = k === "total" ? " font-semibold text-gray-900 dark:text-white" : "";
              return (
                <tr key={k}>
                  <th scope="row" className={`${td} text-left font-medium${forte}`}>{rotulo}</th>
                  <td className={`${td} ${num}${forte}`}>{dinheiro(r.quadro.valores[k])}</td>
                  <td className={`${td} ${num}${forte}`}>{dinheiro(r.quadro.despesas[k])}</td>
                  <td className={`${td} ${num}${forte}`}>{dinheiro(r.quadro.totais[k])}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function JanelaResultadoCalculo({ resultado, aoFechar }: { resultado: ResultadoCalculo; aoFechar: () => void }) {
  const [imprimindo, setImprimindo] = useState(false);
  useEffect(() => {
    if (!imprimindo) return;
    const fim = () => { document.body.classList.remove("imprimindo"); setImprimindo(false); };
    document.body.classList.add("imprimindo");
    window.addEventListener("afterprint", fim, { once: true });
    window.print();
    return () => window.removeEventListener("afterprint", fim);
  }, [imprimindo]);

  return (
    <>
      <Janela aoFechar={aoFechar}>
        <div className="bg-white dark:bg-gray-800 rounded-2xl w-full max-w-5xl shadow-xl">
          <div className={modalHeaderCls}>
            <h2 className={modalTitleCls}>Resultado do cálculo</h2>
            <button type="button" onClick={aoFechar} className={iconBtnCls} aria-label="Fechar"><X size={18} /></button>
          </div>
          <div className="px-6 py-4"><Resultado r={resultado} /></div>
          <div className={modalFooterCls}>
            <Botao variante="secundario" onClick={aoFechar}>Fechar</Botao>
            <Botao icone={<Printer size={15} />} onClick={() => setImprimindo(true)}>Imprimir</Botao>
          </div>
        </div>
      </Janela>
      {createPortal(
        <div className="p-4" data-impressao-calculo>
          <h1 className="text-lg font-bold mb-3">Atualização monetária</h1>
          <Resultado r={resultado} />
        </div>,
        document.body,
      )}
    </>
  );
}
