import { useState, useRef, useEffect } from "react";
import { Upload, Loader2, AlertTriangle, X, Check } from "lucide-react";
import {
  inputCls,
  labelCls,
  sectionTitleCls,
  btnPrimaryCls,
  btnSecondaryCls,
  thCls,
  tdCls,
  trRowCls,
} from "../../../styles/form";
import { useToast } from "../../../hooks/useToast";
import { Toast } from "../../../components/common/Toast";
import { FileDropZone } from "../../../components/ui/FileDropZone";
import { api, getErrorMessage } from "../../../services/api";

interface OpcaoBusca {
  id: number;
  nome: string;
}

interface LinhaImportacao {
  unidade: string | null;
  proprietario: string | null;
  vencimento: string | null;
  valor: number | null;
}

interface ResultadoImportacao {
  formatoDetectado: "detalhado" | "resumido" | "desconhecido";
  linhas: LinhaImportacao[];
  avisos: string[];
  proprietariosSemUnidade: string[];
}

const FORMATO_LABEL: Record<ResultadoImportacao["formatoDetectado"], string> = {
  detalhado: "Relatório de inadimplência detalhado",
  resumido: "Relatório de inadimplência resumido",
  desconhecido: "Modelo não reconhecido",
};

interface ContatoImportado {
  tipoContato: string | null;
  nome: string | null;
  cpf: string | null;
  email: string | null;
  telefone: string | null;
  celular: string | null;
  cep: string | null;
  endereco: string | null;
  complemento: string | null;
  bairro: string | null;
  cidade: string | null;
  uf: string | null;
  observacoes: string | null;
}

interface UnidadeImportada {
  identificacao: string;
  tipo: string | null;
  contatos: ContatoImportado[];
}

interface ResultadoImportacaoUnidades {
  formatoDetectado: "condominio21" | "tabela-responsaveis" | "tabela-nomeada" | "lista-simples" | "desconhecido";
  unidades: UnidadeImportada[];
  avisos: string[];
}

const FORMATO_LABEL_UNIDADES: Record<ResultadoImportacaoUnidades["formatoDetectado"], string> = {
  condominio21: "Relatório de unidades por proprietário/locatário",
  "tabela-responsaveis": "Tabela de responsáveis pelas unidades",
  "tabela-nomeada": "Tabela de unidades com colunas nomeadas",
  "lista-simples": "Lista simples de códigos de unidade",
  desconhecido: "Modelo não reconhecido",
};

const fmtMoney = (v: number | null | undefined) =>
  v != null ? `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}` : "—";

const fmtDate = (d: string | null | undefined) =>
  d ? new Date(d + "T12:00:00").toLocaleDateString("pt-BR") : "—";

export default function ImportacaoExcelPage() {
  const [modo, setModo] = useState<"inadimplencia" | "unidades">("inadimplencia");
  const [file, setFile] = useState<File | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [importando, setImportando] = useState(false);
  const [resultado, setResultado] = useState<ResultadoImportacao | null>(null);
  const [resultadoUnidades, setResultadoUnidades] = useState<ResultadoImportacaoUnidades | null>(null);
  const [correcoes, setCorrecoes] = useState<Record<string, string>>({});
  const [sugestoesUnidade, setSugestoesUnidade] = useState<Record<string, string | null>>({});
  const { toast, showToast } = useToast();

  const trocarModo = (novoModo: "inadimplencia" | "unidades") => {
    setModo(novoModo);
    setFile(null);
    setResultado(null);
    setResultadoUnidades(null);
    setCorrecoes({});
    setSugestoesUnidade({});
  };

  const aplicarCorrecaoUnidade = (nome: string, valorForcado?: string) => {
    const valor = (valorForcado ?? correcoes[nome] ?? "").trim();
    if (!valor || !resultado) return;
    setResultado({
      ...resultado,
      linhas: resultado.linhas.map((l) =>
        l.proprietario === nome && l.unidade == null ? { ...l, unidade: valor } : l
      ),
    });
    setCorrecoes((prev) => {
      const next = { ...prev };
      delete next[nome];
      return next;
    });
  };

  const [cliente, setCliente] = useState("");
  const [clienteId, setClienteId] = useState<number | null>(null);
  const [clienteSugestoes, setClienteSugestoes] = useState<OpcaoBusca[]>([]);
  const [clienteDropdown, setClienteDropdown] = useState(false);
  const clienteRef = useRef<HTMLDivElement>(null);
  const skipClienteSearchRef = useRef(false);

  useEffect(() => {
    setSugestoesUnidade({});
  }, [clienteId]);

  useEffect(() => {
    if (skipClienteSearchRef.current) { skipClienteSearchRef.current = false; return; }
    const q = cliente.trim();
    if (q.length < 2) { setClienteSugestoes([]); setClienteDropdown(false); return; }
    const timer = setTimeout(async () => {
      try {
        const res = await api.get("/v1/gestao-cobranca/clientes");
        const lista = res.data?.data ?? res.data ?? [];
        const filtrada = (lista as any[]).filter((p) => (p.nome ?? "").toLowerCase().includes(q.toLowerCase()));
        setClienteSugestoes(filtrada.slice(0, 10).map((p: any) => ({ id: p.id, nome: p.nome })));
        setClienteDropdown(true);
      } catch { setClienteSugestoes([]); }
    }, 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cliente]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (clienteRef.current && !clienteRef.current.contains(e.target as Node)) setClienteDropdown(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const handleFile = async (f: File | null) => {
    setFile(f);
    setResultado(null);
    setResultadoUnidades(null);
    setCorrecoes({});
    setSugestoesUnidade({});
    if (!f) return;
    setCarregando(true);
    try {
      const fd = new FormData();
      fd.append("arquivo", f);
      if (modo === "inadimplencia") {
        const res = await api.post("/v1/gestao-cobranca/importacao/preview", fd, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        const data: ResultadoImportacao = res.data?.data ?? res.data;
        setResultado(data);
        if (data.formatoDetectado === "desconhecido") {
          showToast("error", "Não foi possível reconhecer o modelo desta planilha.");
        } else {
          showToast("success", `${data.linhas.length} lançamento(s) encontrado(s) no arquivo.`);
        }
      } else {
        const res = await api.post("/v1/gestao-cobranca/importacao/unidades/preview", fd, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        const data: ResultadoImportacaoUnidades = res.data?.data ?? res.data;
        setResultadoUnidades(data);
        if (data.formatoDetectado === "desconhecido") {
          showToast("error", "Não foi possível reconhecer o modelo desta planilha.");
        } else {
          showToast("success", `${data.unidades.length} unidade(s) encontrada(s) no arquivo.`);
        }
      }
    } catch (err) {
      showToast("error", getErrorMessage(err));
    } finally {
      setCarregando(false);
    }
  };

  const pendentesSemUnidade = resultado
    ? resultado.proprietariosSemUnidade.filter((nome) =>
        resultado.linhas.some((l) => l.proprietario === nome && l.unidade == null)
      )
    : [];

  useEffect(() => {
    if (modo !== "inadimplencia" || !clienteId || pendentesSemUnidade.length === 0) return;
    const nomesSemSugestao = pendentesSemUnidade.filter((nome) => !(nome in sugestoesUnidade));
    if (nomesSemSugestao.length === 0) return;
    let cancelado = false;
    (async () => {
      try {
        const res = await api.post("/v1/gestao-cobranca/importacao/sugestoes-unidade", {
          clienteId,
          nomes: nomesSemSugestao,
        });
        const data: Record<string, string | null> = res.data?.data ?? res.data;
        if (!cancelado) setSugestoesUnidade((prev) => ({ ...prev, ...data }));
      } catch {
        // sugestão é só um auxílio visual — se falhar, o usuário ainda pode informar o código manualmente
      }
    })();
    return () => { cancelado = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modo, clienteId, pendentesSemUnidade.join("|")]);

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-gray-800 dark:text-white">Importação de Excel/CSV</h1>
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => trocarModo("inadimplencia")}
          className={`px-4 py-2 rounded-xl text-sm font-medium transition ${
            modo === "inadimplencia"
              ? "bg-brand-600 text-white"
              : "bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-gray-700"
          }`}
        >
          Inadimplência
        </button>
        <button
          type="button"
          onClick={() => trocarModo("unidades")}
          className={`px-4 py-2 rounded-xl text-sm font-medium transition ${
            modo === "unidades"
              ? "bg-brand-600 text-white"
              : "bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-gray-700"
          }`}
        >
          Unidades
        </button>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-4">
        <div className="w-full sm:w-[320px]">
          <label className={labelCls}>Cliente</label>
          <div ref={clienteRef} className="relative flex items-center gap-2">
            <input
              type="text"
              className={inputCls}
              placeholder="Pesquisar cliente..."
              value={cliente}
              autoComplete="off"
              onChange={(e) => { setCliente(e.target.value); setClienteId(null); setClienteDropdown(true); }}
              onFocus={() => clienteSugestoes.length > 0 && setClienteDropdown(true)}
            />
            {cliente && (
              <button
                type="button"
                onClick={() => { skipClienteSearchRef.current = true; setCliente(""); setClienteId(null); }}
                className="text-gray-400 hover:text-red-600 transition"
                title="Limpar cliente"
              >
                <X size={16} />
              </button>
            )}
            {clienteDropdown && clienteSugestoes.length > 0 && (
              <ul className="absolute z-50 top-full left-0 right-0 mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg shadow-lg max-h-48 overflow-y-auto text-xs">
                {clienteSugestoes.map((f) => (
                  <li
                    key={f.id}
                    className="px-3 py-2 cursor-pointer hover:bg-brand-50 dark:hover:bg-brand-900/20 hover:text-brand-600 dark:hover:text-brand-400 text-gray-700 dark:text-gray-300"
                    onMouseDown={() => { skipClienteSearchRef.current = true; setCliente(f.nome); setClienteId(f.id); setClienteDropdown(false); }}
                  >
                    {f.nome}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-4">
        <FileDropZone
          file={file}
          onChange={handleFile}
          accept=".xlsx,.xls"
          maxSizeMB={20}
          className="h-24"
        />
      </div>

      {carregando && (
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-8 flex items-center justify-center gap-2 text-gray-500 dark:text-gray-400">
          <Loader2 size={18} className="animate-spin" /> Lendo o arquivo...
        </div>
      )}

      {resultado && (
        <>
          {resultado.avisos.length > 0 && (
            <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-2xl p-4 space-y-1">
              {resultado.avisos.map((a, i) => (
                <p key={i} className="text-xs text-amber-700 dark:text-amber-400 flex items-start gap-2">
                  <AlertTriangle size={14} className="shrink-0 mt-0.5" /> {a}
                </p>
              ))}
            </div>
          )}

          {pendentesSemUnidade.length > 0 && (
            <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-2xl p-4 space-y-3">
              <p className="text-xs font-semibold text-amber-700 dark:text-amber-400 uppercase tracking-wide">
                Unidades não identificadas — informe manualmente antes de importar
              </p>
              {pendentesSemUnidade.map((nome) => {
                const sugestao = sugestoesUnidade[nome];
                return (
                  <div key={nome} className="flex flex-wrap items-center gap-2">
                    <AlertTriangle size={14} className="shrink-0 text-amber-600" />
                    <span className="text-xs text-amber-700 dark:text-amber-400 w-64 truncate" title={nome}>{nome}</span>
                    <input
                      type="text"
                      className={inputCls}
                      style={{ width: 160 }}
                      placeholder="Código da unidade"
                      value={correcoes[nome] ?? ""}
                      onChange={(e) => setCorrecoes({ ...correcoes, [nome]: e.target.value })}
                      onKeyDown={(e) => { if (e.key === "Enter") aplicarCorrecaoUnidade(nome); }}
                    />
                    <button
                      type="button"
                      className={btnSecondaryCls}
                      disabled={!(correcoes[nome] ?? "").trim()}
                      onClick={() => aplicarCorrecaoUnidade(nome)}
                    >
                      <Check size={14} /> Aplicar
                    </button>
                    {sugestao && (
                      <span className="text-xs text-amber-600 dark:text-amber-500 flex items-center gap-2">
                        A planilha não trouxe a unidade, mas já existe um cadastro com este nome vinculado à unidade{" "}
                        <strong>{sugestao}</strong> — usar essa?
                        <button
                          type="button"
                          className={btnSecondaryCls}
                          onClick={() => aplicarCorrecaoUnidade(nome, sugestao)}
                        >
                          <Check size={14} /> Usar {sugestao}
                        </button>
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <p className={sectionTitleCls}>Preview dos Dados</p>
              <span className="text-xs text-gray-500 dark:text-gray-400">
                {FORMATO_LABEL[resultado.formatoDetectado]} · {resultado.linhas.length} registro(s)
              </span>
            </div>
            <div className="overflow-auto rounded-xl border border-gray-100 dark:border-gray-700" style={{ maxHeight: 660 }}>
              <table className="w-full text-sm">
                <thead className="bg-gray-50 dark:bg-gray-700 sticky top-0 z-10">
                  <tr>
                    <th className={thCls}>Unidade</th>
                    <th className={thCls}>Proprietário</th>
                    <th className={thCls}>Vencimento</th>
                    <th className={thCls + " text-right"}>Valor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                  {resultado.linhas.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="text-center py-8 text-gray-400">
                        Nenhum lançamento encontrado neste arquivo.
                      </td>
                    </tr>
                  ) : (
                    resultado.linhas.map((row, i) => (
                      <tr key={i} className={trRowCls}>
                        <td className={tdCls}>{row.unidade ?? "—"}</td>
                        <td className={tdCls}>{row.proprietario ?? "—"}</td>
                        <td className={tdCls}>{fmtDate(row.vencimento)}</td>
                        <td className={tdCls + " text-right"}>{fmtMoney(row.valor)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {resultadoUnidades && (
        <>
          {resultadoUnidades.avisos.length > 0 && (
            <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-2xl p-4 space-y-1">
              {resultadoUnidades.avisos.map((a, i) => (
                <p key={i} className="text-xs text-amber-700 dark:text-amber-400 flex items-start gap-2">
                  <AlertTriangle size={14} className="shrink-0 mt-0.5" /> {a}
                </p>
              ))}
            </div>
          )}

          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <p className={sectionTitleCls}>Preview dos Dados</p>
              <span className="text-xs text-gray-500 dark:text-gray-400">
                {FORMATO_LABEL_UNIDADES[resultadoUnidades.formatoDetectado]} · {resultadoUnidades.unidades.length} unidade(s)
              </span>
            </div>
            <div className="overflow-auto rounded-xl border border-gray-100 dark:border-gray-700" style={{ maxHeight: 660 }}>
              <table className="w-full text-sm">
                <thead className="bg-gray-50 dark:bg-gray-700 sticky top-0 z-10">
                  <tr>
                    <th className={thCls}>Unidade</th>
                    <th className={thCls}>Nome</th>
                    <th className={thCls}>Tipo</th>
                    <th className={thCls}>CPF/CNPJ</th>
                    <th className={thCls + " max-w-[200px]"}>Email</th>
                    <th className={thCls}>Telefone</th>
                    <th className={thCls}>Celular</th>
                    <th className={thCls}>CEP</th>
                    <th className={thCls}>Endereço</th>
                    <th className={thCls}>Complemento</th>
                    <th className={thCls}>Bairro</th>
                    <th className={thCls}>Cidade</th>
                    <th className={thCls}>UF</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                  {resultadoUnidades.unidades.length === 0 ? (
                    <tr>
                      <td colSpan={13} className="text-center py-8 text-gray-400">
                        Nenhuma unidade encontrada neste arquivo.
                      </td>
                    </tr>
                  ) : (
                    resultadoUnidades.unidades.flatMap((u, i) =>
                      u.contatos.length > 0 ? (
                        u.contatos.map((c, j) => (
                          <tr key={`${i}-${j}`} className={trRowCls}>
                            <td className={tdCls}>{u.identificacao}</td>
                            <td className={tdCls}>{c.nome ?? "—"}</td>
                            <td className={tdCls}>{c.tipoContato ?? "—"}</td>
                            <td className={tdCls}>{c.cpf ?? "—"}</td>
                            <td className={tdCls + " truncate max-w-[200px]"} title={c.email ?? undefined}>{c.email ?? "—"}</td>
                            <td className={tdCls}>{c.telefone ?? "—"}</td>
                            <td className={tdCls}>{c.celular ?? "—"}</td>
                            <td className={tdCls}>{c.cep ?? "—"}</td>
                            <td className={tdCls}>{c.endereco ?? "—"}</td>
                            <td className={tdCls}>{c.complemento ?? "—"}</td>
                            <td className={tdCls}>{c.bairro ?? "—"}</td>
                            <td className={tdCls}>{c.cidade ?? "—"}</td>
                            <td className={tdCls}>{c.uf ?? "—"}</td>
                          </tr>
                        ))
                      ) : (
                        <tr key={`${i}-vazia`} className={trRowCls}>
                          <td className={tdCls}>{u.identificacao}</td>
                          <td className={tdCls} colSpan={12}>
                            — sem dados de ocupante nesta planilha —
                          </td>
                        </tr>
                      )
                    )
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      <div className="flex justify-end">
        <button
          className={btnPrimaryCls}
          disabled={
            importando ||
            (modo === "inadimplencia"
              ? !resultado || resultado.linhas.length === 0
              : !resultadoUnidades || resultadoUnidades.unidades.length === 0)
          }
          onClick={async () => {
            if (!clienteId) {
              showToast("error", "Selecione um cliente antes de importar.");
              return;
            }
            if (modo === "inadimplencia" && pendentesSemUnidade.length > 0) {
              showToast("error", "Informe a unidade dos proprietários pendentes antes de importar.");
              return;
            }
            setImportando(true);
            try {
              if (modo === "inadimplencia") {
                const res = await api.post("/v1/gestao-cobranca/importacao/importar", {
                  clienteId,
                  clienteNome: cliente,
                  linhas: resultado!.linhas,
                });
                const data = res.data?.data ?? res.data;
                const partes = [
                  `${data.registrosCriados} lançamento(s) importado(s) para Registros de Cobrança`,
                  data.unidadesCriadas > 0 ? `${data.unidadesCriadas} unidade(s) nova(s) cadastrada(s)` : null,
                  data.cobrancasCriadas > 0 ? `${data.cobrancasCriadas} cobrança(s) aberta(s)` : null,
                  data.registrosIgnorados > 0 ? `${data.registrosIgnorados} já importado(s) anteriormente (ignorado(s))` : null,
                ].filter(Boolean);
                showToast("success", partes.join(" · "));
              } else {
                const res = await api.post("/v1/gestao-cobranca/importacao/unidades/importar", {
                  clienteId,
                  clienteNome: cliente,
                  unidades: resultadoUnidades!.unidades,
                });
                const data = res.data?.data ?? res.data;
                const partes = [
                  `${data.unidadesCriadas} unidade(s) nova(s) cadastrada(s) em Cadastro de Unidades`,
                  data.unidadesExistentes > 0 ? `${data.unidadesExistentes} unidade(s) já existente(s)` : null,
                  data.contatosCriados > 0 ? `${data.contatosCriados} contato(s) importado(s)` : null,
                ].filter(Boolean);
                showToast("success", partes.join(" · "));
              }
              setFile(null);
              setResultado(null);
              setResultadoUnidades(null);
              setCorrecoes({});
            } catch (err) {
              showToast("error", getErrorMessage(err));
            } finally {
              setImportando(false);
            }
          }}
        >
          {importando ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />} Importar Dados
        </button>
      </div>
    </div>
  );
}
