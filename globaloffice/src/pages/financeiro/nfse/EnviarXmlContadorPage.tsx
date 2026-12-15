import { useEffect, useState } from "react";
import { Mail, Loader2 } from "lucide-react";
import { inputCls, labelCls, btnPrimaryCls } from "../../../styles/form";
import { useToast } from "../../../hooks/useToast";
import { Toast } from "../../../components/common/Toast";
import { api } from "../../../services/api";

const maskPeriodo = (v: string): string => {
  const d = v.replace(/\D/g, "").slice(0, 6);
  if (d.length <= 2) return d;
  return `${d.slice(0, 2)}/${d.slice(2)}`;
};

export default function EnviarXmlContadorPage() {
  const { toast, showToast } = useToast();
  const [periodo, setPeriodo] = useState("");
  const [emailAlternativo, setEmailAlternativo] = useState("");
  const [emailContador, setEmailContador] = useState<string | null>(null);
  const [loadingEmpresa, setLoadingEmpresa] = useState(true);

  useEffect(() => {
    api
      .get("/v1/empresas")
      .then((res) => {
        const lista = Array.isArray(res.data) ? res.data : res.data?.data ?? [];
        const principal = lista.find((e: { principal?: boolean }) => e.principal) ?? lista[0];
        setEmailContador(principal?.emailContador ?? null);
      })
      .catch(() => setEmailContador(null))
      .finally(() => setLoadingEmpresa(false));
  }, []);

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-gray-800 dark:text-white">Enviar XML ao Contador</h1>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-4 space-y-4">
        <div className="flex flex-col gap-1 w-40">
          <label htmlFor="enviar-xml-contador-periodo" className={labelCls}>Período</label>
          <input id="enviar-xml-contador-periodo"
            type="text"
            inputMode="numeric"
            className={inputCls}
            placeholder="00/0000"
            value={periodo}
            onChange={(e) => setPeriodo(maskPeriodo(e.target.value))}
          />
        </div>

        <div className="flex flex-col gap-1">
          <p className={labelCls}>E-mail do Contador</p>
          {loadingEmpresa ? (
            <div className="flex items-center gap-2 text-sm text-gray-400">
              <Loader2 size={14} className="animate-spin" />
              Carregando...
            </div>
          ) : emailContador ? (
            <p className="text-sm text-gray-800 dark:text-white">{emailContador}</p>
          ) : (
            <p className="text-sm text-gray-400 dark:text-gray-500 italic">Contador sem eMail definido</p>
          )}
        </div>

        <div className="flex flex-wrap gap-4 items-end">
          <div className="flex flex-col gap-1 w-72">
            <label htmlFor="enviar-xml-contador-e-mail-alternativo" className={labelCls}>E-mail Alternativo</label>
            <input id="enviar-xml-contador-e-mail-alternativo"
              type="email"
              className={inputCls}
              value={emailAlternativo}
              onChange={(e) => setEmailAlternativo(e.target.value)}
              placeholder="alternativo@escritorio.com.br"
            />
          </div>

          <button
            className={btnPrimaryCls}
            onClick={() => showToast("error", "Funcionalidade em desenvolvimento.")}
          >
            <Mail size={16} />
            Enviar
          </button>
        </div>
      </div>
    </div>
  );
}
