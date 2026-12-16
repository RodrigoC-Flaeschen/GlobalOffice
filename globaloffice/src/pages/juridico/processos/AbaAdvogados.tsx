/* Aba "Advogados" do processo: advogados do escritório e a função de cada um. */
import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import {
  labelCls, selectCls, iconBtnCls, formAlertCls,
  thCls, tdCls, thIdCls, tdIdCls, thAcoesCls, tdAcoesCls, trRowCls, tableCardCls,
} from "../../../styles/form";
import { api, getErrorMessage } from "../../../services/api";
import { Botao } from "../../../components/ui/Botao";
import { IdBadge } from "../../../components/common/IdBadge";
import { ListaVazia } from "../../../components/ui/ListaVazia";
import { CampoBusca, type OpcaoBusca } from "../../../components/juridico/CampoBusca";
import { buscarAdvogados, CLASSIFICACOES_ADVOGADO, type AdvogadoNoProcesso, type ClassificacaoAdvogado } from "./processos";
import { usePermission } from "../../../hooks/usePermission";

interface Props {
  processoId: number;
  advogados: AdvogadoNoProcesso[];
  aoMudar: (mensagem: string) => void;
  aoPerguntar: (opcoes: { title: string; message: string; confirmLabel: string; variant: "danger"; onConfirm: () => void }) => void;
  aoFecharPergunta: () => void;
}

export function AbaAdvogados({ processoId, advogados, aoMudar, aoPerguntar, aoFecharPergunta }: Props) {
  const [advogado, setAdvogado] = useState<OpcaoBusca | null>(null);
  const [classificacao, setClassificacao] = useState<ClassificacaoAdvogado>("titular");
  const [editando, setEditando] = useState<number | null>(null);
  const [gravando, setGravando] = useState(false);
  const [erro, setErro] = useState("");
  const pode = usePermission("processos-cadastro");

  const limpar = () => { setAdvogado(null); setClassificacao("titular"); setEditando(null); setErro(""); };

  const gravar = async () => {
    if (!advogado) { setErro("Escolha o advogado."); return; }
    setGravando(true);
    setErro("");
    const payload = { advogadoId: Number(advogado.id), classificacao };
    try {
      if (editando) await api.put(`/v1/juridico/processos/${processoId}/advogados/${editando}`, payload);
      else await api.post(`/v1/juridico/processos/${processoId}/advogados`, payload);
      limpar();
      aoMudar(editando ? "Advogado alterado." : "Advogado incluído.");
    } catch (err) {
      setErro(getErrorMessage(err));
    } finally {
      setGravando(false);
    }
  };

  const tirar = (v: AdvogadoNoProcesso) => aoPerguntar({
    title: "Tirar advogado", message: `Tirar ${v.advogado?.nome ?? "este advogado"} do processo?`,
    confirmLabel: "Tirar", variant: "danger",
    onConfirm: async () => {
      try {
        await api.delete(`/v1/juridico/processos/${processoId}/advogados/${v.id}`);
        if (editando === v.id) limpar();
        aoMudar("Advogado retirado.");
      } catch (err) {
        setErro(getErrorMessage(err));
      } finally {
        aoFecharPergunta();
      }
    },
  });

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
        <CampoBusca id="advogados-advogado" rotulo="Advogado" valor={advogado} aoEscolher={setAdvogado} buscar={buscarAdvogados} minimo={1} className="md:col-span-2" />
        <div>
          <label htmlFor="advogados-classificacao" className={labelCls}>Classificação</label>
          <select id="advogados-classificacao" value={classificacao} onChange={(e) => setClassificacao(e.target.value as ClassificacaoAdvogado)} className={selectCls}>
            {CLASSIFICACOES_ADVOGADO.map((c) => <option key={c.valor} value={c.valor}>{c.rotulo}</option>)}
          </select>
        </div>
      </div>
      {erro && <p className={formAlertCls} role="alert">{erro}</p>}
      <div className="flex justify-end gap-2">
        {editando && <Botao variante="secundario" onClick={limpar}>Cancelar edição</Botao>}
        {pode.canEdit && (
          <Botao carregando={gravando} icone={editando ? <Pencil size={15} /> : <Plus size={16} />} onClick={gravar}>
            {editando ? "Confirmar edição" : "Incluir novo"}
          </Botao>
        )}
      </div>

      <div className={tableCardCls}>
        {advogados.length === 0 ? (
          <ListaVazia compacto titulo="Nenhum advogado neste processo" />
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-gray-50 dark:bg-gray-700">
              <tr>
                <th className={thCls}>Nome do advogado</th>
                <th className={thCls}>Classificação</th>
                <th className={thIdCls}>Id</th>
                <th className={thAcoesCls}>Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {advogados.map((v) => (
                <tr key={v.id} className={trRowCls}>
                  <td className={`${tdCls} font-medium text-gray-800 dark:text-white`}>{v.advogado?.nome ?? "—"}{v.advogado?.oab ? <span className="ml-2 text-xs text-gray-500">OAB {v.advogado.oab}</span> : null}</td>
                  <td className={tdCls}>{CLASSIFICACOES_ADVOGADO.find((c) => c.valor === v.classificacao)?.rotulo}</td>
                  <td className={tdIdCls}><IdBadge id={v.id} /></td>
                  <td className={tdAcoesCls}>
                    {pode.canEdit && <div className="flex items-center justify-center gap-1">
                      <button className={iconBtnCls} title="Editar" aria-label={`Editar ${v.advogado?.nome}`} onClick={() => { setEditando(v.id); setAdvogado(v.advogado ? { id: v.advogado.id, texto: v.advogado.nome } : null); setClassificacao(v.classificacao); }}><Pencil size={15} /></button>
                      <button className={iconBtnCls} title="Tirar do processo" aria-label={`Tirar ${v.advogado?.nome}`} onClick={() => tirar(v)}><Trash2 size={15} /></button>
                    </div>}

                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
