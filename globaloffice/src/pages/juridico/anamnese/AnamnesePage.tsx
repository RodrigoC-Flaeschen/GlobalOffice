/*
 * Anamnese Jurídica Estratégica (Jurídico › IA, recurso Anamnese IA), como na tela antiga:
 * seis abas (Dados gerais, Partes, Fatos, Estratégia, Provas e Consulta IA) montadas a
 * partir da definição da API (GET juridico/anamnese/campos), salvar e recuperar consultas
 * por referência e enviar o caso à IA escolhida (ChatGPT, Gemini ou Claude).
 */
import { useEffect, useMemo, useState } from "react";
import { Copy, FolderOpen, Save, Sparkles, Trash2, X } from "lucide-react";
import {
  labelCls, inputCls, selectCls, textareaCls, iconBtnCls, formAlertCls, tabCls, tabActiveCls,
  thCls, tdCls, thAcoesCls, tdAcoesCls, tableCardCls, trRowCls,
  modalBoxCls, modalHeaderCls, modalTitleCls, modalFooterCls, fmtDate,
} from "../../../styles/form";
import { api, getErrorMessage } from "../../../services/api";
import { Janela } from "../../../components/ui/Janela";
import { Botao } from "../../../components/ui/Botao";
import { MensagemCampo } from "../../../components/ui/MensagemCampo";
import { ListaVazia } from "../../../components/ui/ListaVazia";
import { ErroCarregamento } from "../../../components/ui/ErroCarregamento";
import { useErrosCampos } from "../../../hooks/useErrosCampos";
import { CampoBusca, type OpcaoBusca } from "../../../components/juridico/CampoBusca";
import { buscarPessoas, dados } from "../processos/processos";
import { usePermission } from "../../../hooks/usePermission";

const BASE = "/v1/juridico/anamnese";

interface Campo { chave: string; rotulo: string; tipo: "texto" | "longo" | "opcao" | "data"; opcoes?: string[]; obrigatorio?: boolean; bloco?: string }
interface Aba { chave: string; rotulo: string; campos: Campo[] }
interface Ia { provedor: string; nome: string }
interface ConsultaSalva { id: number; referencia: string; clienteId: number | null; cliente: string | null; dados: Record<string, string>; resposta: string | null }
interface ConsultaNaLista { id: number; referencia: string; cliente: string | null; atualizadoEm: string }

const ACOES = [
  ["estrategia", "Estratégia processual"],
  ["riscos", "Análise de risco"],
  ["fragilidades", "Identificar fragilidades"],
  ["precedentes", "Buscar precedentes"],
  ["quesitos", "Elaborar quesitos"],
  ["peca", "Gerar peça / petição"],
] as const;
type Acao = (typeof ACOES)[number][0];

function CampoAnamnese({ campo: c, valor, aoMudar, campos }: {
  campo: Campo; valor: string; aoMudar: (v: string) => void; campos: ReturnType<typeof useErrosCampos>;
}) {
  const id = `anamnese-${c.chave}`;
  const comuns = { id, value: valor, ...campos.props(c.chave) };
  const mudar = (v: string) => { campos.limpar(c.chave); aoMudar(v); };
  return (
    <div className={c.tipo === "longo" ? "sm:col-span-2 lg:col-span-3" : ""}>
      <label htmlFor={id} className={labelCls}>{c.rotulo}{c.obrigatorio && <span className="text-red-500"> *</span>}</label>
      {c.tipo === "longo" ? (
        <textarea {...comuns} rows={3} maxLength={10000} onChange={(e) => mudar(e.target.value)} className={campos.cls(c.chave, textareaCls)} />
      ) : c.tipo === "opcao" ? (
        <select {...comuns} onChange={(e) => mudar(e.target.value)} className={campos.cls(c.chave, selectCls)}>
          <option value="">Selecione</option>
          {c.opcoes!.map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
      ) : (
        <input {...comuns} type={c.tipo === "data" ? "date" : "text"} maxLength={200} onChange={(e) => mudar(e.target.value)} className={campos.cls(c.chave, inputCls)} />
      )}
      <MensagemCampo campos={campos} nome={c.chave} />
    </div>
  );
}

export default function AnamnesePage() {
  const campos = useErrosCampos();
  const [abas, setAbas] = useState<Aba[] | null>(null);
  const [ias, setIas] = useState<Ia[]>([]);
  const [erroCarga, setErroCarga] = useState(false);
  const [tentativa, setTentativa] = useState(0);
  const [aba, setAba] = useState("gerais");
  const [valores, setValores] = useState<Record<string, string>>({});
  const [cliente, setCliente] = useState<OpcaoBusca | null>(null);
  const [aberta, setAberta] = useState<{ id: number; referencia: string } | null>(null);
  const [provedor, setProvedor] = useState("");
  const [resposta, setResposta] = useState<string | null>(null);
  const [consultando, setConsultando] = useState(false);
  const [janela, setJanela] = useState<"salvar" | "recuperar" | null>(null);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");

  useEffect(() => {
    setErroCarga(false);
    Promise.all([api.get(`${BASE}/campos`), api.get(`${BASE}/ias`)])
      .then(([c, i]) => {
        setAbas(dados<Aba[]>(c));
        const lista = dados<Ia[]>(i);
        setIas(lista);
        setProvedor((p) => p || lista[0]?.provedor || "");
      })
      .catch(() => setErroCarga(true));
  }, [tentativa]);

  const abaDoCampo = useMemo(
    () => new Map((abas ?? []).flatMap((a) => a.campos.map((c) => [c.chave, a.chave] as const))),
    [abas],
  );

  /** Confere os obrigatórios; com erro, vai para a aba do primeiro campo. */
  const conferir = () => {
    const regras: Record<string, string | false> = {};
    for (const a of abas ?? []) for (const c of a.campos)
      if (c.obrigatorio) regras[c.chave] = !valores[c.chave]?.trim() && `Informe: ${c.rotulo}.`;
    const primeiro = Object.entries(regras).find(([, m]) => m)?.[0];
    if (primeiro) setAba(abaDoCampo.get(primeiro) ?? "gerais");
    // A aba precisa estar na tela para o cursor ir até o campo.
    return new Promise<boolean>((ok) => setTimeout(() => ok(campos.validar(regras)), 0));
  };

  const consultar = async (acao?: Acao) => {
    setErro("");
    if (!provedor) { setErro("Nenhuma IA está configurada. Peça à Qualidata para cadastrar a chave."); return; }
    if (!(await conferir())) return;
    setConsultando(true);
    setResposta(null);
    try {
      const r = await api.post(`${BASE}/consultar`, {
        provedor, acao, dados: valores, clienteId: cliente ? Number(cliente.id) : null, anamneseId: aberta?.id ?? null,
      });
      setResposta(dados<{ resposta: string }>(r).resposta);
    } catch (e) {
      setErro(getErrorMessage(e));
    } finally {
      setConsultando(false);
    }
  };

  const recuperar = async (id: number) => {
    const c = dados<ConsultaSalva>(await api.get(`${BASE}/${id}`));
    setValores(c.dados);
    setCliente(c.clienteId ? { id: c.clienteId, texto: c.cliente ?? "" } : null);
    setResposta(c.resposta);
    setAberta({ id: c.id, referencia: c.referencia });
    setAba("gerais");
    campos.limparTodos();
    setJanela(null);
    setErro("");
    setAviso(`Consulta "${c.referencia}" recuperada.`);
  };

  const apagar = () => {
    setValores({});
    setCliente(null);
    setResposta(null);
    setAberta(null);
    setAba("gerais");
    setErro("");
    setAviso("");
    campos.limparTodos();
  };

  const abrirSalvar = async () => { if (await conferir()) setJanela("salvar"); };
  const pode = usePermission("anamnese");
  const atual = abas?.find((a) => a.chave === aba);

  if (erroCarga) return <ErroCarregamento oQue="a Anamnese Jurídica" aoTentarDeNovo={() => setTentativa((t) => t + 1)} />;
  if (!abas) return <p className="py-10 text-center text-sm text-gray-500 dark:text-gray-400">Carregando…</p>;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">Anamnese Jurídica Estratégica</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {aberta ? <>Consulta salva: <strong className="text-gray-700 dark:text-gray-200">{aberta.referencia}</strong></> : "Preencha o caso por abas e consulte a inteligência artificial."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Botao variante="discreto" icone={<X size={15} />} onClick={apagar}>Apagar campos</Botao>
          <Botao variante="secundario" icone={<FolderOpen size={15} />} onClick={() => setJanela("recuperar")}>Recuperar consulta</Botao>
          {(pode.canCreate || pode.canEdit) && <Botao variante="secundario" icone={<Save size={15} />} onClick={abrirSalvar}>Salvar consulta</Botao>}
        </div>
      </div>

      {erro && <div role="alert" className={`${formAlertCls}`}>{erro}</div>}
      {aviso && !erro && <p role="status" className="text-sm text-green-700 dark:text-green-400">{aviso}</p>}

      <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700">
        <div role="tablist" aria-label="Abas da anamnese" className="flex flex-wrap items-center px-4 pt-3 gap-1 border-b border-gray-100 dark:border-gray-700">
          {abas.map((a) => {
            const comErro = a.campos.some((c) => campos.erro(c.chave));
            return (
              <button key={a.chave} type="button" role="tab" id={`aba-${a.chave}`} aria-selected={aba === a.chave} aria-controls="anamnese-painel"
                onClick={() => setAba(a.chave)} className={aba === a.chave ? tabActiveCls : tabCls}>
                {a.rotulo}{comErro && <span className="ml-1 text-red-500" aria-label="(com erro)">•</span>}
              </button>
            );
          })}
        </div>
        <div id="anamnese-painel" role="tabpanel" aria-labelledby={`aba-${aba}`} className="p-4 space-y-3">
          {aba === "partes" && (
            <div className="max-w-xl">
              <CampoBusca id="anamnese-cliente" rotulo="Cliente" valor={cliente} aoEscolher={setCliente} buscar={buscarPessoas} />
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {atual?.campos.map((c, i) => (
              <div key={c.chave} className="contents">
                {c.bloco && c.bloco !== atual.campos[i - 1]?.bloco && (
                  <h3 className="sm:col-span-2 lg:col-span-3 pt-2 text-sm font-semibold text-gray-800 dark:text-white">{c.bloco}</h3>
                )}
                <CampoAnamnese campo={c} valor={valores[c.chave] ?? ""} campos={campos}
                  aoMudar={(v) => setValores((x) => ({ ...x, [c.chave]: v }))} />
              </div>
            ))}
          </div>
          {aba === "consulta" && (
            <div className="space-y-3 border-t border-gray-100 dark:border-gray-700 pt-3">
              <div className="max-w-xs">
                <label htmlFor="anamnese-ia" className={labelCls}>Inteligência artificial</label>
                {ias.length ? (
                  <select id="anamnese-ia" value={provedor} onChange={(e) => setProvedor(e.target.value)} className={selectCls}>
                    {ias.map((i) => <option key={i.provedor} value={i.provedor}>{i.nome}</option>)}
                  </select>
                ) : (
                  <p className="text-sm text-amber-700 dark:text-amber-300">Nenhuma IA configurada. Peça à Qualidata para cadastrar a chave.</p>
                )}
              </div>
              <div className="flex flex-wrap gap-2" aria-label="Ações rápidas">
                {ACOES.map(([acao, rotulo]) => (
                  <Botao key={acao} variante="secundario" onClick={() => consultar(acao)} disabled={consultando || !ias.length}>{rotulo}</Botao>
                ))}
                <Botao icone={<Sparkles size={15} />} onClick={() => consultar()} disabled={consultando || !ias.length}>Consultar IA</Botao>
              </div>
            </div>
          )}
        </div>
      </div>

      {(consultando || resposta) && (
        <section aria-labelledby="anamnese-resposta" aria-busy={consultando} className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="anamnese-resposta" className="text-sm font-semibold text-gray-800 dark:text-white">Resposta da IA</h2>
            {resposta && (
              <div className="flex gap-2">
                <Botao variante="secundario" icone={<Copy size={15} />} onClick={() => navigator.clipboard.writeText(resposta).then(() => setAviso("Resposta copiada."))}>Copiar</Botao>
              </div>
            )}
          </div>
          {consultando ? (
            <p className="py-6 text-center text-sm text-gray-500 dark:text-gray-400">A IA está analisando o caso. Isso pode levar alguns minutos…</p>
          ) : (
            <>
              <div className="whitespace-pre-wrap text-sm leading-relaxed text-gray-800 dark:text-gray-100">{resposta}</div>
              <p className="text-xs text-gray-500 dark:text-gray-400">Rascunho gerado por inteligência artificial: confira leis, súmulas e julgados antes de usar.</p>
            </>
          )}
        </section>
      )}

      {janela === "salvar" && (
        <JanelaSalvar aberta={aberta} corpo={{ dados: valores, clienteId: cliente ? Number(cliente.id) : null }} aoFechar={() => setJanela(null)}
          aoSalvar={(c) => { setAberta(c); setJanela(null); setAviso(`Consulta "${c.referencia}" salva.`); }} />
      )}
      {janela === "recuperar" && <JanelaRecuperar aoFechar={() => setJanela(null)} aoEscolher={recuperar} />}
    </div>
  );
}

function JanelaSalvar({ aberta, corpo, aoFechar, aoSalvar }: {
  aberta: { id: number; referencia: string } | null;
  corpo: object;
  aoFechar: () => void;
  aoSalvar: (c: { id: number; referencia: string }) => void;
}) {
  const pode = usePermission("anamnese");
  const campos = useErrosCampos();
  const [referencia, setReferencia] = useState(aberta?.referencia ?? "");
  const [gravando, setGravando] = useState(false);
  const [erro, setErro] = useState("");

  const salvar = async (comoNova: boolean) => {
    if (!campos.validar({ referencia: !referencia.trim() && "Informe a referência da consulta." })) return;
    setGravando(true);
    setErro("");
    try {
      const d = { ...corpo, referencia: referencia.trim() };
      const r = aberta && !comoNova ? await api.put(`${BASE}/${aberta.id}`, d) : await api.post(BASE, d);
      const s = dados<ConsultaSalva>(r);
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
          <h2 className={modalTitleCls}>Salvar consulta</h2>
          <button type="button" onClick={aoFechar} className={iconBtnCls} aria-label="Fechar"><X size={18} /></button>
        </div>
        <div className="px-6 py-4 space-y-3">
          {erro && <div role="alert" className={formAlertCls}>{erro}</div>}
          <div>
            <label htmlFor="anamnese-referencia" className={labelCls}>Referência</label>
            <input id="anamnese-referencia" maxLength={120} value={referencia} onChange={(e) => { campos.limpar("referencia"); setReferencia(e.target.value); }}
              {...campos.props("referencia")} className={campos.cls("referencia", inputCls)} placeholder="Ex.: Cobrança - Maria" />
            <MensagemCampo campos={campos} nome="referencia" />
          </div>
        </div>
        <div className={modalFooterCls}>
          <Botao variante="secundario" onClick={aoFechar}>Cancelar</Botao>
          {aberta && pode.canCreate && <Botao variante="secundario" onClick={() => salvar(true)} disabled={gravando}>Salvar como nova</Botao>}
          {(aberta ? pode.canEdit : pode.canCreate) && <Botao icone={<Save size={15} />} onClick={() => salvar(false)} disabled={gravando}>{aberta ? "Atualizar" : "Salvar"}</Botao>}
        </div>
      </div>
    </Janela>
  );
}

function JanelaRecuperar({ aoFechar, aoEscolher }: { aoFechar: () => void; aoEscolher: (id: number) => Promise<void> }) {
  const pode = usePermission("anamnese");
  const [lista, setLista] = useState<ConsultaNaLista[] | null>(null);
  const [excluir, setExcluir] = useState<number | null>(null);
  const [erro, setErro] = useState("");
  const carregar = () => api.get(BASE).then((r) => setLista(dados<ConsultaNaLista[]>(r))).catch((e) => setErro(getErrorMessage(e)));
  useEffect(() => { carregar(); }, []);

  const remover = async (id: number) => {
    try {
      await api.delete(`${BASE}/${id}`);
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
          <h2 className={modalTitleCls}>Recuperar consulta</h2>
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
                      <th className={thCls}>Cliente</th>
                      <th className={thCls}>Salva em</th>
                      <th className={thAcoesCls}>Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                    {lista.length === 0 ? (
                      <ListaVazia comoLinha colunas={4} compacto titulo="Nenhuma consulta salva" descricao='Use "Salvar consulta" para guardar o caso.' />
                    ) : lista.map((c) => (
                      <tr key={c.id} className={trRowCls}>
                        <td className={`${tdCls} !whitespace-normal font-medium text-gray-800 dark:text-gray-100`}>{c.referencia}</td>
                        <td className={`${tdCls} !whitespace-normal`}>{c.cliente ?? "—"}</td>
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
