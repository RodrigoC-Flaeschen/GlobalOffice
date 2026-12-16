/*
 * Abas "Parte Cliente" e "Parte Contrária" do processo: inclui, altera e tira
 * participantes. O principal de cada lado é o que aparece nas listas.
 */
import { useState } from "react";
import { Eraser, Pencil, Plus, Star, Trash2 } from "lucide-react";
import {
  inputCls, labelCls, textareaCls, iconBtnCls, checkboxCls, checkLabelCls, formAlertCls,
  thCls, tdCls, thIdCls, tdIdCls, thAcoesCls, tdAcoesCls, trRowCls, tableCardCls, maskCpf, maskCnpj,
} from "../../../styles/form";
import { api, getErrorMessage } from "../../../services/api";
import { Botao } from "../../../components/ui/Botao";
import { DateInput } from "../../../components/ui/DateInput";
import { IdBadge } from "../../../components/common/IdBadge";
import { ListaVazia } from "../../../components/ui/ListaVazia";
import { EtiquetaStatus } from "../../../components/ui/EtiquetaStatus";
import { CampoBusca, type OpcaoBusca } from "../../../components/juridico/CampoBusca";
import { SelectTabela } from "../../../components/juridico/SelectTabela";
import { buscarPessoas, mascaraValor, valorParaServidor, valorParaTela, type Parte, type Polo } from "./processos";
import { usePermission } from "../../../hooks/usePermission";

interface Props {
  processoId: number;
  polo: Polo;
  partes: Parte[];
  aoMudar: (mensagem: string) => void;
  aoPerguntar: (opcoes: { title: string; message: string; confirmLabel: string; variant: "danger"; onConfirm: () => void }) => void;
  aoFecharPergunta: () => void;
}

const vazio = {
  pessoa: null as OpcaoBusca | null, qualificacaoId: null as number | null, efetivado: false, principal: false,
  valorCausa: "", dataValorCausa: "", valorEconomico: "", dataValorEconomico: "", dataEntregaDocumentacao: "", observacoes: "",
};

const documento = (d: string | null | undefined) => {
  const n = (d ?? "").replace(/\D/g, "");
  return n.length === 11 ? maskCpf(n) : n.length === 14 ? maskCnpj(n) : d || "—";
};

export function AbaPartes({ processoId, polo, partes, aoMudar, aoPerguntar, aoFecharPergunta }: Props) {
  const cliente = polo === "cliente";
  const p = cliente ? "parte-cliente" : "parte-contraria";
  const [form, setForm] = useState(vazio);
  const [editando, setEditando] = useState<number | null>(null);
  const [gravando, setGravando] = useState(false);
  const [erro, setErro] = useState("");
  const pode = usePermission("processos-cadastro");
  const set = <K extends keyof typeof vazio>(k: K, v: (typeof vazio)[K]) => setForm((f) => ({ ...f, [k]: v }));

  const limpar = () => { setForm(vazio); setEditando(null); setErro(""); };
  const editar = (x: Parte) => {
    setEditando(x.id);
    setErro("");
    setForm({
      pessoa: x.pessoa ? { id: x.pessoa.id, texto: x.pessoa.nome } : null,
      qualificacaoId: x.qualificacaoId, efetivado: x.efetivado, principal: x.principal,
      valorCausa: valorParaTela(x.valorCausa), dataValorCausa: x.dataValorCausa ?? "",
      valorEconomico: valorParaTela(x.valorEconomico), dataValorEconomico: x.dataValorEconomico ?? "",
      dataEntregaDocumentacao: x.dataEntregaDocumentacao ?? "", observacoes: x.observacoes ?? "",
    });
  };

  const gravar = async () => {
    if (!form.pessoa) { setErro(cliente ? "Escolha o cliente." : "Escolha a parte contrária."); return; }
    setGravando(true);
    setErro("");
    const payload = {
      polo, pessoaId: Number(form.pessoa.id), qualificacaoId: form.qualificacaoId,
      efetivado: form.efetivado, principal: form.principal,
      valorCausa: valorParaServidor(form.valorCausa), dataValorCausa: form.dataValorCausa || null,
      valorEconomico: valorParaServidor(form.valorEconomico), dataValorEconomico: form.dataValorEconomico || null,
      dataEntregaDocumentacao: form.dataEntregaDocumentacao || null, observacoes: form.observacoes.trim() || null,
    };
    try {
      if (editando) await api.put(`/v1/juridico/processos/${processoId}/partes/${editando}`, payload);
      else await api.post(`/v1/juridico/processos/${processoId}/partes`, payload);
      limpar();
      aoMudar(editando ? "Participante alterado." : "Participante incluído.");
    } catch (err) {
      setErro(getErrorMessage(err));
    } finally {
      setGravando(false);
    }
  };

  const tirar = (x: Parte) => aoPerguntar({
    title: "Tirar participante",
    message: `Tirar ${x.pessoa?.nome ?? "este participante"} do processo?`,
    confirmLabel: "Tirar", variant: "danger",
    onConfirm: async () => {
      try {
        await api.delete(`/v1/juridico/processos/${processoId}/partes/${x.id}`);
        if (editando === x.id) limpar();
        aoMudar("Participante retirado.");
      } catch (err) {
        setErro(getErrorMessage(err));
      } finally {
        aoFecharPergunta();
      }
    },
  });

  const lista = partes.filter((x) => x.polo === polo);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <CampoBusca id={`${p}-pessoa`} rotulo={cliente ? "Cliente" : "Parte contrária"} valor={form.pessoa} aoEscolher={(o) => set("pessoa", o)} buscar={buscarPessoas} className="md:col-span-2" />
        <SelectTabela id={`${p}-qualificacao`} rotulo={cliente ? "Qualificação" : "Qualificação do adverso"} tipo="qualificacoes" nomeItem="qualificação" valor={form.qualificacaoId} aoMudar={(v) => set("qualificacaoId", v)} />
      </div>
      <div className="flex flex-wrap gap-4">
        <label htmlFor={`${p}-efetivado`} className={checkLabelCls}>
          <input id={`${p}-efetivado`} type="checkbox" className={checkboxCls} checked={form.efetivado} onChange={(e) => set("efetivado", e.target.checked)} /> Efetivado no processo
        </label>
        <label htmlFor={`${p}-principal`} className={checkLabelCls}>
          <input id={`${p}-principal`} type="checkbox" className={checkboxCls} checked={form.principal} onChange={(e) => set("principal", e.target.checked)} /> Participante principal
        </label>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 items-end">
        <div>
          <label htmlFor={`${p}-valor-da-causa`} className={labelCls}>Valor da causa (R$)</label>
          <input id={`${p}-valor-da-causa`} inputMode="numeric" value={form.valorCausa} onChange={(e) => set("valorCausa", mascaraValor(e.target.value))} className={`${inputCls} text-right tabular-nums`} />
        </div>
        <div>
          <label htmlFor={`${p}-data-do-valor-da-causa`} className={labelCls}>Data do valor</label>
          <DateInput id={`${p}-data-do-valor-da-causa`} value={form.dataValorCausa} onChange={(e) => set("dataValorCausa", e.target.value)} />
        </div>
        <div>
          <label htmlFor={`${p}-valor-economico`} className={labelCls}>Valor econômico (R$)</label>
          <input id={`${p}-valor-economico`} inputMode="numeric" value={form.valorEconomico} onChange={(e) => set("valorEconomico", mascaraValor(e.target.value))} className={`${inputCls} text-right tabular-nums`} />
        </div>
        <div>
          <label htmlFor={`${p}-data-do-valor-economico`} className={labelCls}>Data do valor</label>
          <DateInput id={`${p}-data-do-valor-economico`} value={form.dataValorEconomico} onChange={(e) => set("dataValorEconomico", e.target.value)} />
        </div>
        <div>
          <label htmlFor={`${p}-entrega-da-documentacao`} className={labelCls}>Entrega da documentação</label>
          <DateInput id={`${p}-entrega-da-documentacao`} value={form.dataEntregaDocumentacao} onChange={(e) => set("dataEntregaDocumentacao", e.target.value)} />
        </div>
      </div>
      <div>
        <label htmlFor={`${p}-observacoes`} className={labelCls}>Observações</label>
        <textarea id={`${p}-observacoes`} maxLength={2000} value={form.observacoes} onChange={(e) => set("observacoes", e.target.value)} className={textareaCls} />
      </div>
      {erro && <p className={formAlertCls} role="alert">{erro}</p>}
      <div className="flex justify-end gap-2">
        <Botao variante="secundario" icone={<Eraser size={15} />} onClick={limpar}>Apagar campos</Botao>
        {pode.canEdit && (
          <Botao carregando={gravando} icone={editando ? <Pencil size={15} /> : <Plus size={16} />} onClick={gravar}>
            {editando ? "Confirmar edição" : "Incluir novo"}
          </Botao>
        )}
      </div>

      <div className={tableCardCls}>
        <h3 className="px-4 pt-3 text-sm font-semibold text-gray-700 dark:text-gray-200">Participantes registrados</h3>
        {lista.length === 0 ? (
          <ListaVazia compacto titulo={cliente ? "Nenhum cliente neste processo" : "Nenhuma parte contrária neste processo"} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  <th className={thCls}>Nome / Razão social</th>
                  <th className={thCls}>CPF / CNPJ</th>
                  <th className={thCls}>Tipo</th>
                  <th className={thCls}>Telefone</th>
                  <th className={thIdCls}>Id</th>
                  <th className={thAcoesCls}>Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {lista.map((x) => (
                  <tr key={x.id} className={trRowCls}>
                    <td className={`${tdCls} font-medium text-gray-800 dark:text-white`}>
                      {x.pessoa?.nome ?? "—"}
                      {x.principal && <EtiquetaStatus status="principal" tom="info" rotulo="Principal" className="ml-2" />}
                    </td>
                    <td className={`${tdCls} tabular-nums`}>{documento(x.pessoa?.cpfCnpj)}</td>
                    <td className={tdCls}>{x.pessoa?.tipo === "pj" ? "Jurídica" : "Física"}</td>
                    <td className={`${tdCls} tabular-nums`}>{x.pessoa?.celular || x.pessoa?.telefone || "—"}</td>
                    <td className={tdIdCls}><IdBadge id={x.id} /></td>
                    <td className={tdAcoesCls}>
                      {pode.canEdit && <div className="flex items-center justify-center gap-1">
                        {!x.principal && (
                          <button className={iconBtnCls} title="Tornar principal" aria-label={`Tornar ${x.pessoa?.nome} principal`} onClick={async () => {
                            try { await api.put(`/v1/juridico/processos/${processoId}/partes/${x.id}`, { principal: true }); aoMudar("Participante principal alterado."); }
                            catch (err) { setErro(getErrorMessage(err)); }
                          }}><Star size={15} /></button>
                        )}
                        <button className={iconBtnCls} title="Editar" aria-label={`Editar ${x.pessoa?.nome}`} onClick={() => editar(x)}><Pencil size={15} /></button>
                        <button className={iconBtnCls} title="Tirar do processo" aria-label={`Tirar ${x.pessoa?.nome}`} onClick={() => tirar(x)}><Trash2 size={15} /></button>
                      </div>}

                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
