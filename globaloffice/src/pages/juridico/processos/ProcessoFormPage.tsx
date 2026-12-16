/*
 * Cadastro e manutenção de um processo, em 5 abas:
 *   Cadastro do processo · Parte Cliente · Parte Contrária · Advogados · Valores do processo.
 * As abas de partes, advogados e valores abrem depois que o processo é gravado.
 * Nomes e visibilidade dos campos seguem a configuração do cliente ("Configurar campos").
 */
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { ArrowLeft, Check, Settings2 } from "lucide-react";
import {
  inputCls, labelCls, selectCls, textareaCls, checkboxCls, checkLabelCls, formAlertCls, radioCls,
  tabBarCls, tabCls, tabActiveCls, UF_ESTADOS,
} from "../../../styles/form";
import { api, getErrorMessage } from "../../../services/api";
import { useAuth } from "../../../hooks/useAuth";
import { useToast } from "../../../hooks/useToast";
import { useConfirmDialog } from "../../../hooks/useConfirmDialog";
import { useErrosCampos } from "../../../hooks/useErrosCampos";
import { Toast } from "../../../components/common/Toast";
import { ConfirmDialog } from "../../../components/common/ConfirmDialog";
import { Botao } from "../../../components/ui/Botao";
import { DateInput } from "../../../components/ui/DateInput";
import { EsqueletoFormulario } from "../../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../../components/ui/ErroCarregamento";
import { MensagemCampo } from "../../../components/ui/MensagemCampo";
import { NumeroProcesso } from "../../../components/juridico/NumeroProcesso";
import { CampoBusca, type OpcaoBusca } from "../../../components/juridico/CampoBusca";
import { SelectTabela } from "../../../components/juridico/SelectTabela";
import { AbaPartes } from "./AbaPartes";
import { AbaAdvogados } from "./AbaAdvogados";
import { JanelaConfigCampos } from "./JanelaConfigCampos";
import {
  buscarAdvogadosContrarios, buscarForos, dados, mascaraValor, useCamposProcesso,
  valorParaServidor, valorParaTela, type Processo,
} from "./processos";
import { usePermission } from "../../../hooks/usePermission";

type Aba = "cadastro" | "cliente" | "contraria" | "advogados" | "valores";
const ABAS: { id: Aba; rotulo: string }[] = [
  { id: "cadastro", rotulo: "Cadastro do processo" },
  { id: "cliente", rotulo: "Parte Cliente" },
  { id: "contraria", rotulo: "Parte Contrária" },
  { id: "advogados", rotulo: "Advogados" },
  { id: "valores", rotulo: "Valores do processo" },
];

const TEXTOS = ["pasta", "numero", "cidadeOrigem", "uf", "objeto", "observacoes", "dataProtocolo", "dataAjuizamento",
  "dataDistribuicao", "dataContestacao", "dataTransitoJulgado", "dataEncerramento", "opcao", "nivel", "gestorId"] as const;
const LISTAS = ["grupoId", "acaoId", "relatorId", "materiaId", "execucaoId", "situacaoId", "classificacaoId", "areaId"] as const;
const VALORES = ["valorCausa", "valorLiquidacao", "valorArbitrado", "sucumbencia", "honorariosPericiais", "honorariosAdvocaticios"] as const;
const DATAS_VALORES = ["dataValorCausa", "dataValorLiquidacao", "dataValorArbitrado", "dataAlvara"] as const;

type Form = Record<(typeof TEXTOS)[number] | (typeof VALORES)[number] | (typeof DATAS_VALORES)[number] | "numeroAlvara", string>
  & Record<(typeof LISTAS)[number], number | null>
  & { tipo: "judicial" | "administrativa"; capturaRobo: boolean; pastaAutomatica: boolean; foro: OpcaoBusca | null; advogadoContrario: OpcaoBusca | null };

const formVazio = (): Form => ({
  ...(Object.fromEntries([...TEXTOS, ...VALORES, ...DATAS_VALORES, "numeroAlvara"].map((k) => [k, ""])) as Record<string, string>),
  ...(Object.fromEntries(LISTAS.map((k) => [k, null])) as Record<string, null>),
  tipo: "judicial", capturaRobo: true, pastaAutomatica: true, foro: null, advogadoContrario: null,
} as Form);

const paraForm = (p: Processo, advContrario: OpcaoBusca | null): Form => {
  const f = formVazio();
  for (const k of TEXTOS) f[k] = (p[k] as string | null) ?? "";
  for (const k of LISTAS) f[k] = p[k];
  for (const k of VALORES) f[k] = valorParaTela(p[k]);
  for (const k of DATAS_VALORES) f[k] = p[k] ?? "";
  f.numeroAlvara = p.numeroAlvara ?? "";
  f.tipo = p.tipo;
  f.capturaRobo = p.capturaRobo;
  f.pastaAutomatica = false;
  f.foro = p.foro ? { id: p.foro.id, texto: p.foro.descricao } : null;
  f.advogadoContrario = advContrario;
  return f;
};

export default function ProcessoFormPage() {
  const { id } = useParams();
  const processoId = id && id !== "novo" ? Number(id) : null;
  const pode = usePermission("processos-cadastro");
  const navigate = useNavigate();
  const { user } = useAuth();
  const administrador = !!user && (user.isMasterTenant || user.isController || user.userType === "gerente");
  const { toast, showToast } = useToast();
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();
  const campos = useErrosCampos();
  const cfg = useCamposProcesso();
  const [processo, setProcesso] = useState<Processo | null>(null);
  const [form, setForm] = useState<Form>(formVazio);
  const [aba, setAba] = useState<Aba>("cadastro");
  const [carregando, setCarregando] = useState(!!processoId);
  const [erroCarga, setErroCarga] = useState(false);
  const [gravando, setGravando] = useState(false);
  const [erro, setErro] = useState("");
  const [usuarios, setUsuarios] = useState<{ id: string; nome: string }[]>([]);
  const [configAberta, setConfigAberta] = useState(false);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));

  const carregar = useCallback(async (manterForm = false) => {
    if (!processoId) return;
    setErroCarga(false);
    try {
      const p = dados<Processo>(await api.get(`/v1/juridico/processos/${processoId}`));
      setProcesso(p);
      if (!manterForm) {
        let adv: OpcaoBusca | null = null;
        if (p.advogadoContrarioId) {
          const achado = (await buscarAdvogadosContrarios("")).find((a) => a.id === p.advogadoContrarioId);
          adv = achado ?? { id: p.advogadoContrarioId, texto: `#${p.advogadoContrarioId}` };
        }
        setForm(paraForm(p, adv));
      }
    } catch {
      setErroCarga(true);
    } finally {
      setCarregando(false);
    }
  }, [processoId]);
  useEffect(() => { carregar(); }, [carregar]);

  useEffect(() => {
    api.get("/v1/users", { params: { page: 1, limit: 100 } }).then((r) => {
      const d = dados<{ data?: { id: string; nome: string }[] } | { id: string; nome: string }[]>(r);
      setUsuarios(Array.isArray(d) ? d : d.data ?? []);
    }).catch(() => {});
  }, []);

  const payloadCadastro = () => {
    const p: Record<string, unknown> = { tipo: form.tipo, capturaRobo: form.capturaRobo };
    for (const k of TEXTOS) p[k] = form[k].trim() || null;
    for (const k of LISTAS) p[k] = form[k];
    p.foroId = form.foro ? Number(form.foro.id) : null;
    p.advogadoContrarioId = form.advogadoContrario ? Number(form.advogadoContrario.id) : null;
    if (!processoId) p.pastaAutomatica = form.pastaAutomatica;
    return p;
  };

  const confirmar = async () => {
    if (!campos.validar({
      pasta: !form.pasta.trim() && !(form.pastaAutomatica && !processoId) && "Informe a pasta ou marque Pasta automática.",
    })) { setAba("cadastro"); return; }
    setGravando(true);
    setErro("");
    try {
      if (processoId) {
        await api.put(`/v1/juridico/processos/${processoId}`, payloadCadastro());
        await carregar();
        showToast("success", "Processo alterado.");
      } else {
        const novo = dados<Processo>(await api.post("/v1/juridico/processos", payloadCadastro()));
        showToast("success", `Processo cadastrado${novo.pasta ? ` na pasta ${novo.pasta}` : ""}. Agora inclua o cliente.`);
        navigate(`/juridico/processos/cadastro/${novo.id}`, { replace: true });
        setAba("cliente");
      }
    } catch (err) {
      setErro(getErrorMessage(err));
      setAba("cadastro");
    } finally {
      setGravando(false);
    }
  };

  const salvarValores = async () => {
    if (!processoId) return;
    setGravando(true);
    setErro("");
    const p: Record<string, unknown> = { numeroAlvara: form.numeroAlvara.trim() || null };
    for (const k of VALORES) p[k] = valorParaServidor(form[k]);
    for (const k of DATAS_VALORES) p[k] = form[k] || null;
    try {
      await api.put(`/v1/juridico/processos/${processoId}`, p);
      await carregar(true);
      showToast("success", "Valores salvos.");
    } catch (err) {
      setErro(getErrorMessage(err));
    } finally {
      setGravando(false);
    }
  };

  const recarregarAbas = (msg: string) => { showToast("success", msg); carregar(true); };

  // ─── Campos com rótulo e visibilidade configuráveis ─────────────────────────
  const rot = cfg.rotulo;
  const ver = cfg.visivel;
  const idDe = (c: string) => `processo-${c}`;
  const texto = (c: (typeof TEXTOS)[number], padrao: string, extra?: React.InputHTMLAttributes<HTMLInputElement>) => ver(c) && (
    <div>
      <label htmlFor={idDe(c)} className={labelCls}>{rot(c, padrao)}</label>
      <input id={idDe(c)} value={form[c]} onChange={(e) => set(c, e.target.value)} className={inputCls} {...extra} />
    </div>
  );
  const data = (c: (typeof TEXTOS)[number], padrao: string) => ver(c) && (
    <div>
      <label htmlFor={idDe(c)} className={labelCls}>{rot(c, padrao)}</label>
      <DateInput id={idDe(c)} value={form[c]} onChange={(e) => set(c, e.target.value)} />
    </div>
  );
  const lista = (c: (typeof LISTAS)[number], padrao: string, tipo: string, nomeItem: string) => {
    const chave = c.replace(/Id$/, "");
    return ver(chave) && (
      <SelectTabela id={idDe(chave)} rotulo={rot(chave, padrao)} tipo={tipo} nomeItem={nomeItem} valor={form[c]} aoMudar={(v) => set(c, v)} />
    );
  };

  if (carregando) return <EsqueletoFormulario campos={12} colunas={3} />;
  if (erroCarga) return <ErroCarregamento oQue="o processo" aoTentarDeNovo={() => carregar()} />;

  const titulo = processoId ? `Processo ${processo?.pasta ?? ""}`.trim() : "Novo processo";

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <ConfirmDialog open={dialog.open} title={dialog.title} message={dialog.message} confirmLabel={dialog.confirmLabel} variant={dialog.variant} onConfirm={dialog.onConfirm} onCancel={closeDialog} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to="/juridico/processos/cadastro" className="inline-flex items-center gap-1 text-xs text-gray-500 hover:text-brand-600"><ArrowLeft size={13} /> Voltar para a lista</Link>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">{titulo}</h1>
          {processo?.numero && <NumeroProcesso numero={processo.numero} className="text-sm text-gray-600 dark:text-gray-300" />}
          {processo?.dataEncerramento && <p className="text-xs text-warning-600">Processo encerrado.</p>}
        </div>
        <div className="flex gap-2">
          {administrador && <Botao variante="secundario" icone={<Settings2 size={15} />} onClick={() => setConfigAberta(true)}>Configurar campos</Botao>}
          {aba === "cadastro" && (processoId ? pode.canEdit : pode.canCreate) && <Botao carregando={gravando} icone={<Check size={16} />} onClick={confirmar}>Confirmar operação</Botao>}
        </div>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700">
        <div className={tabBarCls} role="tablist">
          {ABAS.map((a) => {
            const bloqueada = a.id !== "cadastro" && !processoId;
            return (
              <button key={a.id} type="button" role="tab" aria-selected={aba === a.id} disabled={bloqueada}
                title={bloqueada ? "Grave o processo para liberar esta aba" : undefined}
                className={`${aba === a.id ? tabActiveCls : tabCls} disabled:opacity-40 disabled:cursor-not-allowed`} onClick={() => setAba(a.id)}>
                {a.rotulo}
              </button>
            );
          })}
        </div>

        <div className="p-6 space-y-4">
          {erro && <p className={formAlertCls} role="alert">{erro}</p>}

          {aba === "cadastro" && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
                <div>
                  <label htmlFor="processo-pasta" className={labelCls}>{rot("pasta", "Pasta")}</label>
                  <input id="processo-pasta" maxLength={30} value={form.pasta} disabled={form.pastaAutomatica && !processoId}
                    placeholder={form.pastaAutomatica && !processoId ? "Gerada ao gravar" : undefined}
                    onChange={(e) => set("pasta", e.target.value)} {...campos.props("pasta")} className={campos.cls("pasta", inputCls)} />
                  <MensagemCampo campos={campos} nome="pasta" />
                </div>
                <div className="flex flex-col gap-1 pb-1">
                  {!processoId && (
                    <label htmlFor="processo-pasta-automatica" className={checkLabelCls}>
                      <input id="processo-pasta-automatica" type="checkbox" className={checkboxCls} checked={form.pastaAutomatica} onChange={(e) => set("pastaAutomatica", e.target.checked)} /> Pasta automática
                    </label>
                  )}
                  <label htmlFor="processo-captura" className={checkLabelCls}>
                    <input id="processo-captura" type="checkbox" className={checkboxCls} checked={form.capturaRobo} onChange={(e) => set("capturaRobo", e.target.checked)} /> Captura comunicações pelo robô
                  </label>
                </div>
                <div className="md:col-span-2">
                  <label htmlFor="processo-numero" className={labelCls}>{rot("numero", "Nº do processo")}</label>
                  <input id="processo-numero" maxLength={50} placeholder="0000000-00.0000.0.00.0000" value={form.numero} onChange={(e) => set("numero", e.target.value)} className={`${inputCls} font-mono tabular-nums`} />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <fieldset>
                  <legend className={labelCls}>{rot("tipo", "Tipo de ação")}</legend>
                  <div className="flex gap-4 pt-2">
                    {([["judicial", "Judicial"], ["administrativa", "Administrativa"]] as const).map(([v, r]) => (
                      <label key={v} className={checkLabelCls}><input type="radio" name="processo-tipo" className={radioCls} checked={form.tipo === v} onChange={() => set("tipo", v)} /> {r}</label>
                    ))}
                  </div>
                </fieldset>
                {lista("grupoId", "Grupo", "grupos-clientes", "grupo")}
                {ver("foro") && <CampoBusca id="processo-foro" rotulo={rot("foro", "Foro")} valor={form.foro} aoEscolher={(o) => set("foro", o)} buscar={buscarForos} className="md:col-span-2" />}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                {lista("acaoId", "Ação", "tipos-acao", "ação")}
                {texto("cidadeOrigem", "Cidade de origem", { maxLength: 100 })}
                {ver("uf") && (
                  <div>
                    <label htmlFor="processo-uf" className={labelCls}>{rot("uf", "UF")}</label>
                    <select id="processo-uf" value={form.uf} onChange={(e) => set("uf", e.target.value)} className={selectCls}>
                      <option value="">—</option>
                      {UF_ESTADOS.map((u) => <option key={u} value={u}>{u}</option>)}
                    </select>
                  </div>
                )}
                {ver("advogadoContrario") && <CampoBusca id="processo-advogado-contrario" rotulo={rot("advogadoContrario", "Advogado contrário")} valor={form.advogadoContrario} aoEscolher={(o) => set("advogadoContrario", o)} buscar={buscarAdvogadosContrarios} minimo={1} />}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                {lista("relatorId", "Relator", "relatores", "relator")}
                {lista("materiaId", "Matéria", "materias", "matéria")}
                {ver("gestor") && (
                  <div>
                    <label htmlFor="processo-gestor" className={labelCls}>{rot("gestor", "Gestor do processo")}</label>
                    <select id="processo-gestor" value={form.gestorId} onChange={(e) => set("gestorId", e.target.value)} className={selectCls}>
                      <option value="">— Selecione —</option>
                      {usuarios.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
                    </select>
                  </div>
                )}
                {lista("execucaoId", "Execução", "tipos-execucao", "execução")}
                {lista("situacaoId", "Situação", "situacoes-processo", "situação")}
                {lista("classificacaoId", "Classificação", "class-processos", "classificação")}
                {lista("areaId", "Área do direito", "areas", "área do direito")}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {ver("objeto") && (
                  <div>
                    <label htmlFor="processo-objeto" className={labelCls}>{rot("objeto", "Objeto da ação")}</label>
                    <textarea id="processo-objeto" value={form.objeto} onChange={(e) => set("objeto", e.target.value)} className={textareaCls} />
                  </div>
                )}
                {ver("observacoes") && (
                  <div>
                    <label htmlFor="processo-observacoes" className={labelCls}>{rot("observacoes", "Observações")}</label>
                    <textarea id="processo-observacoes" value={form.observacoes} onChange={(e) => set("observacoes", e.target.value)} className={textareaCls} />
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-4">
                {data("dataProtocolo", "Protocolo")}
                {data("dataAjuizamento", "Ajuizamento")}
                {data("dataDistribuicao", "Distribuição")}
                {data("dataContestacao", "Contestação")}
                {data("dataTransitoJulgado", "Trânsito em julgado")}
                {data("dataEncerramento", "Encerramento")}
              </div>

              <div className="flex flex-wrap gap-8">
                {ver("opcao") && (
                  <fieldset>
                    <legend className={labelCls}>{rot("opcao", "Opção")}</legend>
                    <div className="flex gap-4 pt-1">
                      {([["individual", "Individual"], ["coletivo", "Coletivo"]] as const).map(([v, r]) => (
                        <label key={v} className={checkLabelCls}><input type="radio" name="processo-opcao" className={radioCls} checked={form.opcao === v} onChange={() => set("opcao", v)} /> {r}</label>
                      ))}
                    </div>
                  </fieldset>
                )}
                {ver("nivel") && (
                  <fieldset>
                    <legend className={labelCls}>{rot("nivel", "Nível")}</legend>
                    <div className="flex gap-4 pt-1">
                      {([["originario", "Originário"], ["recurso", "Recurso"]] as const).map(([v, r]) => (
                        <label key={v} className={checkLabelCls}><input type="radio" name="processo-nivel" className={radioCls} checked={form.nivel === v} onChange={() => set("nivel", v)} /> {r}</label>
                      ))}
                    </div>
                  </fieldset>
                )}
              </div>
            </>
          )}

          {aba === "cliente" && processo && <AbaPartes processoId={processo.id} polo="cliente" partes={processo.partes} aoMudar={recarregarAbas} aoPerguntar={askConfirm} aoFecharPergunta={closeDialog} />}
          {aba === "contraria" && processo && <AbaPartes processoId={processo.id} polo="contraria" partes={processo.partes} aoMudar={recarregarAbas} aoPerguntar={askConfirm} aoFecharPergunta={closeDialog} />}
          {aba === "advogados" && processo && <AbaAdvogados processoId={processo.id} advogados={processo.advogados} aoMudar={recarregarAbas} aoPerguntar={askConfirm} aoFecharPergunta={closeDialog} />}

          {aba === "valores" && processo && (
            <>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 items-end">
                {([
                  ["valorCausa", "Valor da causa", "dataValorCausa"],
                  ["valorLiquidacao", "Valor da liquidação", "dataValorLiquidacao"],
                  ["valorArbitrado", "Valor arbitrado", "dataValorArbitrado"],
                ] as const).map(([v, r, d]) => (
                  <div key={v} className="contents">
                    <div>
                      <label htmlFor={idDe(v)} className={labelCls}>{r} (R$)</label>
                      <input id={idDe(v)} inputMode="numeric" value={form[v]} onChange={(e) => set(v, mascaraValor(e.target.value))} className={`${inputCls} text-right tabular-nums`} />
                    </div>
                    <div>
                      <label htmlFor={idDe(d)} className={labelCls}>Data ({r.toLowerCase()})</label>
                      <DateInput id={idDe(d)} value={form[d]} onChange={(e) => set(d, e.target.value)} />
                    </div>
                  </div>
                ))}
                <div>
                  <label htmlFor="processo-sucumbencia" className={labelCls}>Sucumbência (R$)</label>
                  <input id="processo-sucumbencia" inputMode="numeric" value={form.sucumbencia} onChange={(e) => set("sucumbencia", mascaraValor(e.target.value))} className={`${inputCls} text-right tabular-nums`} />
                </div>
                <div>
                  <label htmlFor="processo-numeroAlvara" className={labelCls}>Nº do alvará</label>
                  <input id="processo-numeroAlvara" maxLength={50} value={form.numeroAlvara} onChange={(e) => set("numeroAlvara", e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label htmlFor="processo-dataAlvara" className={labelCls}>Data do alvará</label>
                  <DateInput id="processo-dataAlvara" value={form.dataAlvara} onChange={(e) => set("dataAlvara", e.target.value)} />
                </div>
                <div>
                  <label htmlFor="processo-honorariosPericiais" className={labelCls}>Honorários periciais (R$)</label>
                  <input id="processo-honorariosPericiais" inputMode="numeric" value={form.honorariosPericiais} onChange={(e) => set("honorariosPericiais", mascaraValor(e.target.value))} className={`${inputCls} text-right tabular-nums`} />
                </div>
                <div>
                  <label htmlFor="processo-honorariosAdvocaticios" className={labelCls}>Honorários advocatícios (R$)</label>
                  <input id="processo-honorariosAdvocaticios" inputMode="numeric" value={form.honorariosAdvocaticios} onChange={(e) => set("honorariosAdvocaticios", mascaraValor(e.target.value))} className={`${inputCls} text-right tabular-nums`} />
                </div>
              </div>
              <div className="flex justify-end">
                {pode.canEdit && <Botao carregando={gravando} icone={<Check size={16} />} onClick={salvarValores}>Salvar valores</Botao>}

              </div>
            </>
          )}
        </div>
      </div>

      {configAberta && (
        <JanelaConfigCampos campos={cfg.campos} aoFechar={() => setConfigAberta(false)}
          aoGravar={(c) => { cfg.setCampos(c); setConfigAberta(false); showToast("success", "Campos configurados."); }} />
      )}
    </div>
  );
}
