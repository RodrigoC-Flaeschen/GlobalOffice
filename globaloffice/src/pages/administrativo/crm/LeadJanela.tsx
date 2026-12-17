/*
 * Janela do lead (CRM): cadastro, ações (converter em cliente, marcar como perdido,
 * reabrir, enviar mensagem, excluir) e histórico de contatos.
 */
import { useCallback, useEffect, useState } from "react";
import { MessageCircle, Mail, UserCheck, X, XCircle, RotateCcw, Trash2 } from "lucide-react";
import {
  checkLabelCls,
  iconBtnCls,
  inputCls,
  labelCls,
  modalBoxCls,
  modalFooterCls,
  modalHeaderCls,
  modalOverlayCls,
  modalTitleCls,
  radioCls,
  sectionTitleCls,
  selectCls,
  textareaCls,
} from "../../../styles/form";
import { api, getErrorMessage } from "../../../services/api";
import { Botao } from "../../../components/ui/Botao";
import { Janela } from "../../../components/ui/Janela";
import { DateInput } from "../../../components/ui/DateInput";
import { EsqueletoFormulario } from "../../../components/ui/Esqueleto";
import { formatarDataHora } from "../../../utils/formatar";
import { cn } from "../../../utils";
import {
  MOTIVOS_PERDA,
  ORIGENS,
  TIPOS_CONTATO,
  corpo,
  type Estagio,
  type Lead,
  type TipoContato,
  type Usuario,
} from "./comum";

interface Props {
  /** null = lead novo. */
  leadId: number | null;
  /** Estágio da coluna onde o "+" foi clicado (lead novo). */
  estagioInicial?: number;
  /** Abre já pedindo o motivo da perda (lead solto na coluna de perdido). */
  iniciarPerda?: boolean;
  estagios: Estagio[];
  usuarios: Usuario[];
  podeEditar: boolean;
  podeExcluir: boolean;
  aoFechar: () => void;
  /** Algo mudou: a tela recarrega o funil. */
  aoMudar: () => void;
  aoAvisar: (tipo: "success" | "error", msg: string) => void;
  aoEnviar: (lead: { id: number; nome: string }, canal: "whatsapp" | "email") => void;
  aoConfirmar: (titulo: string, mensagem: string, rotulo: string, acao: () => Promise<void>) => void;
}

type Form = {
  nome: string;
  tipo: "pf" | "pj";
  cpfCnpj: string;
  celular: string;
  email: string;
  origem: string;
  indicadoPor: string;
  areaInteresse: string;
  necessidade: string;
  valorEstimado: string;
  responsavelId: string;
  estagioId: string;
  proximoContato: string;
  proximaAcao: string;
};

const vazio = (estagioId: number | undefined): Form => ({
  nome: "", tipo: "pf", cpfCnpj: "", celular: "", email: "", origem: "", indicadoPor: "", areaInteresse: "",
  necessidade: "", valorEstimado: "", responsavelId: "", estagioId: estagioId ? String(estagioId) : "",
  proximoContato: "", proximaAcao: "",
});

const doLead = (l: Lead): Form => ({
  nome: l.nome, tipo: l.tipo, cpfCnpj: l.cpfCnpj ?? "", celular: l.celular ?? "", email: l.email ?? "",
  origem: l.origem ?? "", indicadoPor: l.indicadoPor ?? "", areaInteresse: l.areaInteresse ?? "",
  necessidade: l.necessidade ?? "", valorEstimado: l.valorEstimado === null ? "" : String(l.valorEstimado),
  responsavelId: l.responsavelId ?? "", estagioId: String(l.estagioId), proximoContato: l.proximoContato ?? "",
  proximaAcao: l.proximaAcao ?? "",
});

export function LeadJanela(p: Props) {
  const [lead, setLead] = useState<Lead | null>(null);
  const [form, setForm] = useState<Form>(vazio(p.estagioInicial));
  const [carregando, setCarregando] = useState(p.leadId !== null);
  const [gravando, setGravando] = useState(false);
  const [erro, setErro] = useState("");
  const [perda, setPerda] = useState<{ motivo: string; observacao: string } | null>(null);
  const [contato, setContato] = useState<{ tipo: TipoContato; texto: string }>({ tipo: "ligacao", texto: "" });

  const carregar = useCallback(async (id: number) => {
    setCarregando(true);
    try {
      const l = corpo<Lead>(await api.get(`/v1/crm/leads/${id}`));
      setLead(l);
      setForm(doLead(l));
      return l;
    } catch (err) {
      setErro(getErrorMessage(err));
    } finally {
      setCarregando(false);
    }
  }, []);

  const { leadId, iniciarPerda } = p;
  useEffect(() => {
    if (leadId === null) return;
    void carregar(leadId).then((l) => {
      if (iniciarPerda && l && !l.fechadoEm) setPerda({ motivo: MOTIVOS_PERDA[0], observacao: "" });
    });
  }, [leadId, iniciarPerda, carregar]);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));
  const encerrado = !!lead?.fechadoEm;
  const editavel = p.podeEditar || p.leadId === null;
  const estagiosDoFunil = p.estagios.filter((e) => e.ativo && !e.fechamento);

  /** Executa uma ação do lead e recarrega a janela e o funil. */
  const acao = async (fazer: () => Promise<unknown>, sucesso: string) => {
    setErro("");
    try {
      await fazer();
      p.aoAvisar("success", sucesso);
      p.aoMudar();
      if (lead) await carregar(lead.id);
    } catch (err) {
      setErro(getErrorMessage(err));
    }
  };

  const gravar = async (e: React.FormEvent) => {
    e.preventDefault();
    setGravando(true);
    setErro("");
    const dados = {
      nome: form.nome,
      tipo: form.tipo,
      cpfCnpj: form.cpfCnpj,
      celular: form.celular,
      email: form.email,
      origem: form.origem,
      indicadoPor: form.origem.startsWith("Indicação") ? form.indicadoPor : "",
      areaInteresse: form.areaInteresse,
      necessidade: form.necessidade,
      valorEstimado: form.valorEstimado.trim() === "" ? null : Number(form.valorEstimado.replace(",", ".")),
      responsavelId: form.responsavelId || null,
      proximoContato: form.proximoContato || null,
      proximaAcao: form.proximaAcao,
    };
    try {
      if (lead) {
        await api.put(`/v1/crm/leads/${lead.id}`, dados);
        p.aoAvisar("success", "Lead alterado.");
        p.aoMudar();
        await carregar(lead.id);
      } else {
        const novo = corpo<Lead>(
          await api.post("/v1/crm/leads", {
            ...dados,
            responsavelId: form.responsavelId || undefined,
            estagioId: form.estagioId ? Number(form.estagioId) : undefined,
          }),
        );
        p.aoAvisar("success", "Lead cadastrado.");
        p.aoMudar();
        setLead(novo);
        setForm(doLead(novo));
      }
    } catch (err) {
      setErro(getErrorMessage(err));
    } finally {
      setGravando(false);
    }
  };

  const registrarContato = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lead) return;
    await acao(() => api.post(`/v1/crm/leads/${lead.id}/contatos`, contato), "Contato registrado.");
    setContato((c) => ({ ...c, texto: "" }));
  };

  const titulo = p.leadId === null && !lead ? "Novo lead" : lead?.nome ?? "Lead";

  return (
    <Janela aoFechar={p.aoFechar} className={modalOverlayCls}>
      <div className={cn(modalBoxCls, "max-w-4xl")}>
        <div className={modalHeaderCls}>
          <h2 className={modalTitleCls}>{titulo}</h2>
          <button type="button" aria-label="Fechar" onClick={p.aoFechar} className={iconBtnCls}><X size={18} /></button>
        </div>

        {carregando ? (
          <div className="p-6"><EsqueletoFormulario campos={8} /></div>
        ) : (
          <>
            {lead && (
              <div className="flex flex-wrap items-center gap-2 px-6 pt-4">
                {lead.pessoaId ? (
                  <span className="rounded-full bg-green-50 dark:bg-green-900/30 px-3 py-1 text-xs font-medium text-green-700 dark:text-green-300">
                    Cliente (cadastro nº {lead.pessoaId})
                  </span>
                ) : lead.motivoPerda ? (
                  <span className="rounded-full bg-red-50 dark:bg-red-900/30 px-3 py-1 text-xs font-medium text-red-700 dark:text-red-300">
                    Perdido: {lead.motivoPerda}
                  </span>
                ) : null}
                <div className="ml-auto flex flex-wrap gap-2">
                  {p.podeEditar && (
                    <>
                      <Botao variante="secundario" className="py-1.5" icone={<MessageCircle size={15} />} onClick={() => p.aoEnviar(lead, "whatsapp")}>WhatsApp</Botao>
                      <Botao variante="secundario" className="py-1.5" icone={<Mail size={15} />} onClick={() => p.aoEnviar(lead, "email")}>E-mail</Botao>
                      {!lead.pessoaId && !encerrado && (
                        <Botao
                          variante="secundario"
                          className="py-1.5"
                          icone={<UserCheck size={15} />}
                          onClick={() =>
                            p.aoConfirmar(
                              "Converter em cliente",
                              `Converter "${lead.nome}" em cliente? Se já houver alguém com o mesmo CPF/CNPJ no cadastro de pessoas, o lead é ligado a esse cadastro; senão, um cadastro novo é criado.`,
                              "Converter",
                              () => acao(() => api.post(`/v1/crm/leads/${lead.id}/converter`), "Lead convertido em cliente."),
                            )
                          }
                        >
                          Converter em cliente
                        </Botao>
                      )}
                      {!lead.pessoaId && !encerrado && (
                        <Botao variante="secundario" className="py-1.5" icone={<XCircle size={15} />} onClick={() => setPerda({ motivo: MOTIVOS_PERDA[0], observacao: "" })}>
                          Marcar como perdido
                        </Botao>
                      )}
                      {!lead.pessoaId && encerrado && (
                        <Botao variante="secundario" className="py-1.5" icone={<RotateCcw size={15} />} onClick={() => acao(() => api.post(`/v1/crm/leads/${lead.id}/reabrir`), "Lead reaberto.")}>
                          Reabrir
                        </Botao>
                      )}
                    </>
                  )}
                  {p.podeExcluir && (
                    <Botao
                      variante="discreto"
                      className="py-1.5"
                      icone={<Trash2 size={15} />}
                      onClick={() =>
                        p.aoConfirmar("Excluir lead", `Excluir o lead "${lead.nome}"?`, "Excluir", async () => {
                          try {
                            await api.delete(`/v1/crm/leads/${lead.id}`);
                            p.aoAvisar("success", "Lead excluído.");
                            p.aoMudar();
                            p.aoFechar();
                          } catch (err) {
                            p.aoAvisar("error", getErrorMessage(err));
                          }
                        })
                      }
                    >
                      Excluir
                    </Botao>
                  )}
                </div>
              </div>
            )}

            {perda && lead && (
              <div className="mx-6 mt-4 rounded-xl border border-red-200 dark:border-red-800 bg-red-50/50 dark:bg-red-900/20 p-4 space-y-3">
                <div className="flex flex-wrap gap-4">
                  <div className="w-72">
                    <label htmlFor="lead-motivo-perda" className={`${labelCls} block mb-1`}>Motivo da perda *</label>
                    <select id="lead-motivo-perda" value={perda.motivo} onChange={(e) => setPerda({ ...perda, motivo: e.target.value })} className={selectCls}>
                      {MOTIVOS_PERDA.map((m) => <option key={m}>{m}</option>)}
                    </select>
                  </div>
                  <div className="flex-1 min-w-60">
                    <label htmlFor="lead-obs-perda" className={`${labelCls} block mb-1`}>Observação</label>
                    <input id="lead-obs-perda" value={perda.observacao} maxLength={2000} onChange={(e) => setPerda({ ...perda, observacao: e.target.value })} className={inputCls} />
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <Botao variante="secundario" onClick={() => setPerda(null)}>Cancelar</Botao>
                  <Botao
                    variante="perigo"
                    onClick={async () => {
                      await acao(() => api.post(`/v1/crm/leads/${lead.id}/perder`, perda), "Lead marcado como perdido.");
                      setPerda(null);
                    }}
                  >
                    Confirmar perda
                  </Botao>
                </div>
              </div>
            )}

            <form onSubmit={gravar}>
              <fieldset disabled={!editavel} className="px-6 py-4 grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2">
                  <label htmlFor="lead-nome" className={`${labelCls} block mb-1`}>Nome *</label>
                  <input id="lead-nome" required maxLength={200} value={form.nome} onChange={(e) => set("nome", e.target.value)} className={inputCls} />
                </div>
                <fieldset>
                  <legend className={`${labelCls} block mb-1`}>Pessoa</legend>
                  <div className="flex gap-4 pt-1.5">
                    {([["pf", "Física"], ["pj", "Jurídica"]] as const).map(([v, r]) => (
                      <label key={v} className={checkLabelCls}>
                        <input type="radio" name="lead-tipo" checked={form.tipo === v} onChange={() => set("tipo", v)} className={radioCls} />
                        {r}
                      </label>
                    ))}
                  </div>
                </fieldset>
                <div>
                  <label htmlFor="lead-doc" className={`${labelCls} block mb-1`}>{form.tipo === "pj" ? "CNPJ" : "CPF"}</label>
                  <input id="lead-doc" maxLength={20} value={form.cpfCnpj} onChange={(e) => set("cpfCnpj", e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label htmlFor="lead-celular" className={`${labelCls} block mb-1`}>Celular / WhatsApp</label>
                  <input id="lead-celular" type="tel" maxLength={20} value={form.celular} onChange={(e) => set("celular", e.target.value)} className={inputCls} placeholder="(51) 99999-9999" />
                </div>
                <div>
                  <label htmlFor="lead-email" className={`${labelCls} block mb-1`}>E-mail</label>
                  <input id="lead-email" type="email" maxLength={200} value={form.email} onChange={(e) => set("email", e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label htmlFor="lead-origem" className={`${labelCls} block mb-1`}>Origem</label>
                  <select id="lead-origem" value={form.origem} onChange={(e) => set("origem", e.target.value)} className={selectCls}>
                    <option value="">-- Selecionar --</option>
                    {form.origem && !ORIGENS.includes(form.origem) && <option>{form.origem}</option>}
                    {ORIGENS.map((o) => <option key={o}>{o}</option>)}
                  </select>
                </div>
                {form.origem.startsWith("Indicação") && (
                  <div>
                    <label htmlFor="lead-indicado" className={`${labelCls} block mb-1`}>Indicado por</label>
                    <input id="lead-indicado" maxLength={200} value={form.indicadoPor} onChange={(e) => set("indicadoPor", e.target.value)} className={inputCls} />
                  </div>
                )}
                <div>
                  <label htmlFor="lead-area" className={`${labelCls} block mb-1`}>Área de interesse</label>
                  <input id="lead-area" maxLength={100} value={form.areaInteresse} onChange={(e) => set("areaInteresse", e.target.value)} className={inputCls} placeholder="Ex.: Trabalhista" />
                </div>
                <div>
                  <label htmlFor="lead-valor" className={`${labelCls} block mb-1`}>Valor estimado (R$)</label>
                  <input id="lead-valor" inputMode="decimal" value={form.valorEstimado} onChange={(e) => set("valorEstimado", e.target.value)} className={inputCls} placeholder="0,00" />
                </div>
                {lead?.dadosFormulario && (
                  <div className="md:col-span-3">
                    <p className={`${labelCls} block mb-1`}>Mensagem do formulário do site</p>
                    <p className="whitespace-pre-wrap rounded-lg bg-gray-50 dark:bg-gray-700/50 border border-gray-200 dark:border-gray-600 p-2 text-sm text-gray-700 dark:text-gray-200">{lead.dadosFormulario}</p>
                  </div>
                )}
                <div className="md:col-span-3">
                  <label htmlFor="lead-necessidade" className={`${labelCls} block mb-1`}>O que a pessoa precisa</label>
                  <textarea id="lead-necessidade" maxLength={5000} value={form.necessidade} onChange={(e) => set("necessidade", e.target.value)} className={textareaCls} />
                </div>
                <div>
                  <label htmlFor="lead-responsavel" className={`${labelCls} block mb-1`}>Responsável</label>
                  <select id="lead-responsavel" value={form.responsavelId} onChange={(e) => set("responsavelId", e.target.value)} className={selectCls}>
                    <option value="">{lead ? "-- Sem responsável --" : "Eu"}</option>
                    {p.usuarios.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
                  </select>
                </div>
                {!lead && (
                  <div>
                    <label htmlFor="lead-estagio" className={`${labelCls} block mb-1`}>Estágio</label>
                    <select id="lead-estagio" value={form.estagioId} onChange={(e) => set("estagioId", e.target.value)} className={selectCls}>
                      <option value="">{estagiosDoFunil[0]?.nome ?? "Primeiro estágio"}</option>
                      {estagiosDoFunil.slice(1).map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}
                    </select>
                  </div>
                )}
                <div>
                  <label htmlFor="lead-proximo" className={`${labelCls} block mb-1`}>Próximo contato</label>
                  <DateInput id="lead-proximo" value={form.proximoContato} onChange={(e) => set("proximoContato", e.target.value)} />
                </div>
                <div className={lead ? "md:col-span-2" : ""}>
                  <label htmlFor="lead-acao" className={`${labelCls} block mb-1`}>O que fazer</label>
                  <input id="lead-acao" maxLength={200} value={form.proximaAcao} onChange={(e) => set("proximaAcao", e.target.value)} className={inputCls} placeholder="Ex.: ligar para marcar a reunião" />
                </div>
              </fieldset>
              {erro && <p role="alert" className="px-6 pb-2 text-sm text-red-600">{erro}</p>}
              {editavel && (
                <div className="flex justify-end px-6 pb-4">
                  <Botao type="submit" carregando={gravando}>{lead ? "Gravar alterações" : "Cadastrar lead"}</Botao>
                </div>
              )}
            </form>

            {lead && (
              <section className="border-t border-gray-100 dark:border-gray-700 px-6 py-4 space-y-3" aria-labelledby="lead-historico">
                <h3 id="lead-historico" className={sectionTitleCls}>Histórico de contatos</h3>
                {p.podeEditar && (
                  <form onSubmit={registrarContato} className="flex flex-wrap items-end gap-3">
                    <div className="w-40">
                      <label htmlFor="contato-tipo" className={`${labelCls} block mb-1`}>Tipo</label>
                      <select id="contato-tipo" value={contato.tipo} onChange={(e) => setContato({ ...contato, tipo: e.target.value as TipoContato })} className={selectCls}>
                        {Object.entries(TIPOS_CONTATO).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
                      </select>
                    </div>
                    <div className="flex-1 min-w-60">
                      <label htmlFor="contato-texto" className={`${labelCls} block mb-1`}>O que foi tratado</label>
                      <input id="contato-texto" required maxLength={5000} value={contato.texto} onChange={(e) => setContato({ ...contato, texto: e.target.value })} className={inputCls} />
                    </div>
                    <Botao type="submit" variante="secundario">Registrar contato</Botao>
                  </form>
                )}
                {lead.historico.length === 0 ? (
                  <p className="text-sm text-gray-500">Nenhum contato registrado ainda.</p>
                ) : (
                  <ul className="space-y-2" aria-label="Contatos">
                    {lead.historico.map((c) => (
                      <li key={c.id} className="rounded-lg bg-gray-50 dark:bg-gray-900/40 px-3 py-2 text-sm">
                        <div className="flex flex-wrap gap-x-2 text-2xs text-gray-500">
                          <span className="font-semibold text-gray-700 dark:text-gray-300">{TIPOS_CONTATO[c.tipo]}</span>
                          <span>{formatarDataHora(c.createdAt)}</span>
                          {c.usuario && <span>· {c.usuario}</span>}
                        </div>
                        <p className="whitespace-pre-wrap text-gray-700 dark:text-gray-200">{c.texto}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}
          </>
        )}

        <div className={modalFooterCls}>
          <Botao variante="secundario" onClick={p.aoFechar}>Fechar</Botao>
        </div>
      </div>
    </Janela>
  );
}

export default LeadJanela;
