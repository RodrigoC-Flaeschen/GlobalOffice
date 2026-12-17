/*
 * Janela do devedor: dados do cadastro (devedor, credor, matrícula, UF, grupo) e, depois
 * de gravado, as parcelas da dívida (competência, vencimento, valor original).
 * O devedor é uma pessoa do cadastro; se ainda não existir, dá para cadastrá-la aqui.
 */
import { useState } from "react";
import { Pencil, Plus, Trash2, UserPlus, X } from "lucide-react";
import {
  iconBtnCls, inputCls, labelCls, selectCls, textareaCls, modalOverlayCls, modalBoxCls, modalHeaderCls, modalTitleCls,
  modalFooterCls, formAlertCls, thCls, tdCls, thAcoesCls, tdAcoesCls, fmtDate, UF_ESTADOS, maskCpf,
} from "../../../styles/form";
import { api, getErrorMessage } from "../../../services/api";
import { Janela } from "../../../components/ui/Janela";
import { Botao } from "../../../components/ui/Botao";
import { MensagemCampo } from "../../../components/ui/MensagemCampo";
import { useErrosCampos } from "../../../hooks/useErrosCampos";
import { CampoBusca, type OpcaoBusca } from "../../../components/juridico/CampoBusca";
import { SelectTabela } from "../../../components/juridico/SelectTabela";
import { buscarPessoas, dados, mascaraValor, valorParaServidor, valorParaTela } from "../processos/processos";
import { dinheiro } from "../financeiro/financeiro";
import { BASE_DEVEDORES, competenciaTela, type DetalheDevedor, type Divida } from "./devedores";
import { usePermission } from "../../../hooks/usePermission";
import { DateInput } from "../../../components/ui/DateInput";

interface Props {
  /** Devedor aberto, ou null para um novo. */
  devedor: DetalheDevedor | null;
  aoFechar: (mudou: boolean) => void;
}

const DIVIDA_VAZIA = { competencia: "", vencimento: "", valor: "", observacao: "" };

export function JanelaDevedor({ devedor: inicial, aoFechar }: Props) {
  const [d, setD] = useState<DetalheDevedor | null>(inicial);
  const [pessoa, setPessoa] = useState<OpcaoBusca | null>(inicial ? { id: inicial.pessoaId, texto: inicial.nome } : null);
  const [novaPessoa, setNovaPessoa] = useState<{ nome: string; cpf: string } | null>(null);
  const [credor, setCredor] = useState<OpcaoBusca | null>(inicial?.credorId ? { id: inicial.credorId, texto: inicial.credor ?? "" } : null);
  const [form, setForm] = useState({
    matricula: inicial?.matricula ?? "",
    uf: inicial?.uf ?? "",
    grupoId: inicial?.grupoId ?? null as number | null,
    observacoes: inicial?.observacoes ?? "",
  });
  const [divida, setDivida] = useState(DIVIDA_VAZIA);
  const [editando, setEditando] = useState<number | null>(null);
  const [gravando, setGravando] = useState(false);
  const [mudou, setMudou] = useState(false);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const pode = usePermission("devedores-cadastro");
  const campos = useErrosCampos();

  const gravar = async (e: React.FormEvent) => {
    e.preventDefault();
    campos.limparTodos();
    if (!pessoa && !novaPessoa) { campos.marcar("pessoa", "Escolha o devedor ou cadastre a pessoa."); return; }
    if (novaPessoa && !novaPessoa.nome.trim()) { campos.marcar("novaNome", "Informe o nome do devedor."); return; }
    setGravando(true);
    setErro("");
    try {
      let pessoaId = pessoa ? Number(pessoa.id) : 0;
      if (novaPessoa) {
        const p = dados<{ id: number; nome: string }>(await api.post("/v1/pessoas", {
          tipo: "pf", nome: novaPessoa.nome.trim(), cpfCnpj: novaPessoa.cpf.trim() || null,
        }));
        pessoaId = p.id;
        setPessoa({ id: p.id, texto: p.nome });
        setNovaPessoa(null);
      }
      const corpo = {
        pessoaId,
        credorId: credor ? Number(credor.id) : null,
        matricula: form.matricula.trim() || null,
        uf: form.uf || null,
        grupoId: form.grupoId,
        observacoes: form.observacoes.trim() || null,
      };
      const salvo = dados<DetalheDevedor>(d
        ? await api.put(`${BASE_DEVEDORES}/${d.id}`, corpo)
        : await api.post(BASE_DEVEDORES, corpo));
      setD(salvo);
      setMudou(true);
      setAviso(d ? "Devedor alterado." : "Devedor incluído. Agora registre as parcelas da dívida.");
    } catch (err) {
      setErro(getErrorMessage(err));
    } finally {
      setGravando(false);
    }
  };

  const gravarDivida = async () => {
    if (!d) return;
    campos.limparTodos();
    const valor = valorParaServidor(divida.valor);
    let ok = true;
    if (!divida.vencimento) { campos.marcar("vencimento", "Informe o vencimento."); ok = false; }
    if (!valor) { campos.marcar("valorDivida", "Informe o valor original."); ok = false; }
    if (!ok) return;
    setErro("");
    try {
      const corpo = { competencia: divida.competencia || null, vencimento: divida.vencimento, valor, observacao: divida.observacao.trim() || null };
      const lista = dados<Divida[]>(editando
        ? await api.put(`${BASE_DEVEDORES}/${d.id}/dividas/${editando}`, corpo)
        : await api.post(`${BASE_DEVEDORES}/${d.id}/dividas`, corpo));
      setD({ ...d, dividas: lista });
      setDivida(DIVIDA_VAZIA);
      setEditando(null);
      setMudou(true);
      setAviso(editando ? "Parcela alterada." : "Parcela incluída.");
    } catch (err) {
      setErro(getErrorMessage(err));
    }
  };

  const excluirDivida = async (x: Divida) => {
    if (!d) return;
    try {
      const lista = dados<Divida[]>(await api.delete(`${BASE_DEVEDORES}/${d.id}/dividas/${x.id}`));
      setD({ ...d, dividas: lista });
      setMudou(true);
      setAviso("Parcela excluída.");
    } catch (err) {
      setErro(getErrorMessage(err));
    }
  };

  const total = (d?.dividas ?? []).reduce((s, x) => s + Math.round(x.valor * 100), 0) / 100;

  return (
    <Janela aoFechar={() => aoFechar(mudou)} className={modalOverlayCls}>
      <div className={`${modalBoxCls} my-auto max-w-4xl`}>
        <div className={modalHeaderCls}>
          <h2 className={modalTitleCls}>{d ? `Devedor · ${d.nome}` : "Novo devedor"}</h2>
          <button type="button" aria-label="Fechar" onClick={() => aoFechar(mudou)} className={iconBtnCls}><X size={18} /></button>
        </div>
        <div className="p-6 space-y-5">
          <form onSubmit={gravar} noValidate className="space-y-3" aria-label="Dados do devedor">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                {novaPessoa ? (
                  <div className="grid grid-cols-3 gap-2">
                    <div className="col-span-2">
                      <label htmlFor="devedor-novo-nome" className={labelCls}>Nome do devedor</label>
                      <input id="devedor-novo-nome" value={novaPessoa.nome} onChange={(e) => setNovaPessoa({ ...novaPessoa, nome: e.target.value })} {...campos.props("novaNome")} className={campos.cls("novaNome", inputCls)} />
                      <MensagemCampo campos={campos} nome="novaNome" />
                    </div>
                    <div>
                      <label htmlFor="devedor-novo-cpf" className={labelCls}>CPF</label>
                      <input id="devedor-novo-cpf" inputMode="numeric" value={novaPessoa.cpf} onChange={(e) => setNovaPessoa({ ...novaPessoa, cpf: maskCpf(e.target.value) })} className={inputCls} />
                    </div>
                    <button type="button" className="col-span-3 text-left text-xs text-brand-600 hover:underline" onClick={() => setNovaPessoa(null)}>Procurar no cadastro de pessoas</button>
                  </div>
                ) : (
                  <>
                    <CampoBusca id="devedor-pessoa" rotulo="Devedor" valor={pessoa} aoEscolher={(v) => { campos.limpar("pessoa"); setPessoa(v); }} buscar={buscarPessoas} inputProps={campos.props("pessoa")} />
                    <MensagemCampo campos={campos} nome="pessoa" />
                    {!d && (
                      <button type="button" className="mt-1 inline-flex items-center gap-1 text-xs text-brand-600 hover:underline" onClick={() => { setPessoa(null); setNovaPessoa({ nome: "", cpf: "" }); }}>
                        <UserPlus size={13} /> Cadastrar nova pessoa
                      </button>
                    )}
                  </>
                )}
              </div>
              <CampoBusca id="devedor-credor" rotulo="Credor (cliente)" valor={credor} aoEscolher={setCredor} buscar={buscarPessoas} />
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="devedor-matricula" className={labelCls}>Matrícula</label>
                  <input id="devedor-matricula" maxLength={30} value={form.matricula} onChange={(e) => setForm({ ...form, matricula: e.target.value })} className={inputCls} />
                </div>
                <div>
                  <label htmlFor="devedor-uf" className={labelCls}>UF</label>
                  <select id="devedor-uf" value={form.uf} onChange={(e) => setForm({ ...form, uf: e.target.value })} className={selectCls}>
                    <option value="">—</option>
                    {UF_ESTADOS.map((u) => <option key={u} value={u}>{u}</option>)}
                  </select>
                </div>
              </div>
              <SelectTabela id="devedor-grupo" rotulo="Grupo" tipo="grupos-clientes" nomeItem="grupo" valor={form.grupoId} aoMudar={(v) => setForm({ ...form, grupoId: v })} />
            </div>
            <div>
              <label htmlFor="devedor-observacoes" className={labelCls}>Observações</label>
              <textarea id="devedor-observacoes" rows={2} value={form.observacoes} onChange={(e) => setForm({ ...form, observacoes: e.target.value })} className={textareaCls} />
            </div>
            <div className="flex justify-end">
              {(d ? pode.canEdit : pode.canCreate) && <Botao type="submit" carregando={gravando}>{d ? "Gravar alterações" : "Incluir devedor"}</Botao>}
            </div>
          </form>

          {d && (
            <section aria-labelledby="devedor-dividas" className="space-y-3 border-t border-gray-100 dark:border-gray-700 pt-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 id="devedor-dividas" className="text-sm font-semibold text-gray-800 dark:text-white">Parcelas da dívida</h3>
                <p className="text-sm text-gray-600 dark:text-gray-300">Dívida original: <strong>{dinheiro(total)}</strong></p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 items-end">
                <div>
                  <label htmlFor="divida-competencia" className={labelCls}>Competência</label>
                  <input id="divida-competencia" type="month" value={divida.competencia} onChange={(e) => setDivida({ ...divida, competencia: e.target.value })} className={inputCls} />
                </div>
                <div>
                  <label htmlFor="divida-vencimento" className={labelCls}>Vencimento</label>
                  <DateInput id="divida-vencimento" value={divida.vencimento} onChange={(e) => { campos.limpar("vencimento"); setDivida({ ...divida, vencimento: e.target.value }); }} {...campos.props("vencimento")} className={campos.cls("vencimento", inputCls)} />
                  <MensagemCampo campos={campos} nome="vencimento" />
                </div>
                <div>
                  <label htmlFor="divida-valor" className={labelCls}>Valor original</label>
                  <input id="divida-valor" inputMode="decimal" value={divida.valor} onChange={(e) => { campos.limpar("valorDivida"); setDivida({ ...divida, valor: mascaraValor(e.target.value) }); }} {...campos.props("valorDivida")} className={campos.cls("valorDivida", inputCls)} />
                  <MensagemCampo campos={campos} nome="valorDivida" />
                </div>
                <div>
                  <label htmlFor="divida-observacao" className={labelCls}>Observação</label>
                  <input id="divida-observacao" maxLength={200} value={divida.observacao} onChange={(e) => setDivida({ ...divida, observacao: e.target.value })} className={inputCls} />
                </div>
                <div className="flex gap-2">
                  {pode.canEdit && <Botao type="button" variante="secundario" icone={<Plus size={15} />} onClick={gravarDivida}>{editando ? "Atualizar parcela" : "Incluir parcela"}</Botao>}
                  {editando && <Botao type="button" variante="discreto" onClick={() => { setEditando(null); setDivida(DIVIDA_VAZIA); }}>Cancelar</Botao>}
                </div>
              </div>
              {d.dividas.length === 0 ? (
                <p className="text-sm text-gray-500 dark:text-gray-400">Nenhuma parcela registrada.</p>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-gray-100 dark:border-gray-700">
                  <table className="w-full text-sm" aria-label="Parcelas registradas">
                    <thead className="bg-gray-50 dark:bg-gray-700">
                      <tr>
                        <th className={thCls}>Competência</th>
                        <th className={thCls}>Vencimento</th>
                        <th className={`${thCls} text-right`}>Valor original</th>
                        <th className={thCls}>Observação</th>
                        <th className={thAcoesCls}>Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                      {d.dividas.map((x) => (
                        <tr key={x.id}>
                          <td className={tdCls}>{competenciaTela(x.competencia)}</td>
                          <td className={tdCls}>{fmtDate(x.vencimento)}</td>
                          <td className={`${tdCls} text-right tabular-nums`}>{dinheiro(x.valor)}</td>
                          <td className={tdCls}>{x.observacao ?? "—"}</td>
                          <td className={tdAcoesCls}>
                            {pode.canEdit && <div className="flex justify-end gap-1">
                              <button type="button" className={iconBtnCls} title="Alterar parcela" aria-label={`Alterar parcela de ${fmtDate(x.vencimento)}`}
                                onClick={() => { setEditando(x.id); setDivida({ competencia: x.competencia ?? "", vencimento: x.vencimento, valor: valorParaTela(x.valor), observacao: x.observacao ?? "" }); }}>
                                <Pencil size={15} />
                              </button>
                              <button type="button" className={iconBtnCls} title="Excluir parcela" aria-label={`Excluir parcela de ${fmtDate(x.vencimento)}`} onClick={() => excluirDivida(x)}><Trash2 size={15} /></button>
                            </div>}

                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
          {aviso && !erro && <p role="status" className="text-sm text-green-700 dark:text-green-400">{aviso}</p>}
          {erro && <p className={formAlertCls} role="alert">{erro}</p>}
        </div>
        <div className={modalFooterCls}>
          <Botao type="button" variante="discreto" onClick={() => aoFechar(mudou)}>Fechar</Botao>
        </div>
      </div>
    </Janela>
  );
}
