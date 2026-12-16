/*
 * Configurações Diários: como os robôs de captura trabalham para este cliente.
 * Uma linha só no banco do cliente; sem gravação ainda, valem os padrões do servidor.
 */
import { useEffect, useState } from "react";
import { Save } from "lucide-react";
import { formAlertCls, labelCls, radioCls } from "../../../styles/form";
import { api, getErrorMessage } from "../../../services/api";
import { useToast } from "../../../hooks/useToast";
import { Toast } from "../../../components/common/Toast";
import { Botao } from "../../../components/ui/Botao";
import { ErroCarregamento } from "../../../components/ui/ErroCarregamento";
import { dados } from "../processos/processos";
import { usePermission } from "../../../hooks/usePermission";

interface Config {
  cadastrarProcessos: boolean;
  capturaDatajud: boolean;
  capturaDjen: boolean;
  chaveBuscaDjen: "advogado" | "parte";
  iaPrazos: boolean;
}
type Pergunta = keyof Omit<Config, "chaveBuscaDjen">;

const PERGUNTAS: { campo: Pergunta; texto: string }[] = [
  { campo: "cadastrarProcessos", texto: "Cadastrar automaticamente os processos novos encontrados nas publicações?" },
  { campo: "capturaDatajud", texto: "Buscar andamentos no DataJud (CNJ)?" },
  { campo: "capturaDjen", texto: "Capturar publicações no DJEN (Diário de Justiça Eletrônico Nacional)?" },
  { campo: "iaPrazos", texto: "Usar a IA para sugerir os prazos das publicações?" },
];

export default function ConfigDiariosPage() {
  const [config, setConfig] = useState<Config | null>(null);
  const [erroCarga, setErroCarga] = useState(false);
  const [gravando, setGravando] = useState(false);
  const [erro, setErro] = useState("");
  const { toast, showToast } = useToast();
  const pode = usePermission("diarios-config");

  const carregar = () => {
    setErroCarga(false);
    api.get("/v1/juridico/diarios/config").then((r) => setConfig(dados<Config>(r))).catch(() => setErroCarga(true));
  };
  useEffect(carregar, []);

  const gravar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!config) return;
    setGravando(true);
    setErro("");
    const { cadastrarProcessos, capturaDatajud, capturaDjen, chaveBuscaDjen, iaPrazos } = config;
    try {
      setConfig(dados<Config>(await api.put("/v1/juridico/diarios/config", { cadastrarProcessos, capturaDatajud, capturaDjen, chaveBuscaDjen, iaPrazos })));
      showToast("success", "Configurações gravadas.");
    } catch (err) {
      setErro(getErrorMessage(err));
    } finally {
      setGravando(false);
    }
  };

  const simNao = (campo: Pergunta, texto: string) => (
    <fieldset key={campo} className="flex flex-wrap items-center justify-between gap-3 py-3">
      <legend className="sr-only">{texto}</legend>
      <span className="text-sm text-gray-700 dark:text-gray-200" aria-hidden="true">{texto}</span>
      <div className="flex gap-4">
        {([true, false] as const).map((v) => (
          <label key={String(v)} className="flex items-center gap-1 text-sm text-gray-700 dark:text-gray-300 cursor-pointer">
            <input type="radio" name={`config-${campo}`} className={radioCls} checked={config?.[campo] === v} onChange={() => setConfig((c) => c && { ...c, [campo]: v })} />
            {v ? "Sim" : "Não"}
          </label>
        ))}
      </div>
    </fieldset>
  );

  return (
    <div className="space-y-4 max-w-3xl">
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <div>
        <h1 className="text-xl font-bold text-gray-800 dark:text-white">Configurações Diários</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">Como os robôs de captura trabalham para o escritório.</p>
      </div>
      {erroCarga ? (
        <ErroCarregamento oQue="as configurações" aoTentarDeNovo={carregar} />
      ) : !config ? (
        <p className="text-sm text-gray-500">Carregando...</p>
      ) : (
        <form onSubmit={gravar} noValidate className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 px-5 py-2">
          <div className="divide-y divide-gray-100 dark:divide-gray-700">
            {PERGUNTAS.slice(0, 3).map((p) => simNao(p.campo, p.texto))}
            <fieldset className="flex flex-wrap items-center justify-between gap-3 py-3">
              <legend className="sr-only">Buscar no DJEN pelo nome do</legend>
              <span className={`${labelCls} mb-0 text-sm font-normal text-gray-700 dark:text-gray-200`} aria-hidden="true">Buscar no DJEN pelo nome do</span>
              <div className="flex gap-4">
                {([["advogado", "Advogado"], ["parte", "Cliente (parte)"]] as const).map(([v, r]) => (
                  <label key={v} className="flex items-center gap-1 text-sm text-gray-700 dark:text-gray-300 cursor-pointer">
                    <input type="radio" name="config-chaveBuscaDjen" className={radioCls} checked={config.chaveBuscaDjen === v} onChange={() => setConfig((c) => c && { ...c, chaveBuscaDjen: v })} />
                    {r}
                  </label>
                ))}
              </div>
            </fieldset>
            {PERGUNTAS.slice(3).map((p) => simNao(p.campo, p.texto))}
          </div>
          {erro && <p className={`${formAlertCls} mt-3`} role="alert">{erro}</p>}
          <div className="flex justify-end py-3">
            {pode.canEdit && <Botao type="submit" icone={<Save size={15} />} carregando={gravando}>Gravar</Botao>}

          </div>
        </form>
      )}
    </div>
  );
}
