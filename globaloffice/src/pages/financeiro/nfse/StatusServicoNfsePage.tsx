import { useState } from "react";
import { CloudDownload, Loader2 } from "lucide-react";
import { btnPrimaryCls, inputCls, labelCls, textareaCls } from "../../../styles/form";
import { useToast } from "../../../hooks/useToast";
import { Toast } from "../../../components/common/Toast";

interface StatusServico {
  ambiente: string;
  versaoAplicativo: string;
  codigoStatus: string;
  uf: string;
  descricao: string;
  recebimento: string;
  tempo: string;
  retorno: string;
  observacao: string;
  parametros: string;
}

const emptyStatus = (): StatusServico => ({
  ambiente: "",
  versaoAplicativo: "",
  codigoStatus: "",
  uf: "",
  descricao: "",
  recebimento: "",
  tempo: "",
  retorno: "",
  observacao: "",
  parametros: "",
});

export default function StatusServicoNfsePage() {
  const { toast, showToast } = useToast();
  const [status] = useState<StatusServico>(emptyStatus());
  const [consultando, setConsultando] = useState(false);

  const handleConsultarStatus = () => {
    setConsultando(true);
    setTimeout(() => {
      setConsultando(false);
      showToast("error", "Funcionalidade em desenvolvimento.");
    }, 400);
  };

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-gray-800 dark:text-white">Status do Serviço</h1>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 dark:border-gray-700">
          <span className="flex items-center gap-2 text-sm font-semibold text-gray-700 dark:text-gray-200">
            <CloudDownload size={16} />
            Posição Atual do WebService
          </span>
          <button className={btnPrimaryCls} onClick={handleConsultarStatus} disabled={consultando}>
            {consultando ? <Loader2 size={16} className="animate-spin" /> : <CloudDownload size={16} />}
            Consultar Status
          </button>
        </div>

        <div className="p-4 space-y-4">
          <div className="flex flex-wrap gap-4">
            <div className="flex flex-col gap-1 w-52">
              <label htmlFor="status-servico-nfse-ambiente" className={labelCls}>Ambiente</label>
              <input id="status-servico-nfse-ambiente" type="text" className={inputCls} value={status.ambiente} readOnly />
            </div>
            <div className="flex flex-col gap-1 w-52">
              <label htmlFor="status-servico-nfse-versao-do-aplicativo" className={labelCls}>Versão do Aplicativo</label>
              <input id="status-servico-nfse-versao-do-aplicativo" type="text" className={inputCls} value={status.versaoAplicativo} readOnly />
            </div>
            <div className="flex flex-col gap-1 w-52">
              <label htmlFor="status-servico-nfse-codigo-do-status" className={labelCls}>Código do Status</label>
              <input id="status-servico-nfse-codigo-do-status" type="text" className={inputCls} value={status.codigoStatus} readOnly />
            </div>
          </div>

          <div className="flex flex-wrap gap-4">
            <div className="flex flex-col gap-1 w-52">
              <label htmlFor="status-servico-nfse-uf" className={labelCls}>UF</label>
              <input id="status-servico-nfse-uf" type="text" className={inputCls} value={status.uf} readOnly />
            </div>
            <div className="flex flex-col gap-1 w-52">
              <label htmlFor="status-servico-nfse-descricao" className={labelCls}>Descrição</label>
              <input id="status-servico-nfse-descricao" type="text" className={inputCls} value={status.descricao} readOnly />
            </div>
            <div className="flex flex-col gap-1 w-52">
              <label htmlFor="status-servico-nfse-recebimento" className={labelCls}>Recebimento</label>
              <input id="status-servico-nfse-recebimento" type="text" className={inputCls} value={status.recebimento} readOnly />
            </div>
          </div>

          <div className="flex flex-wrap gap-4">
            <div className="flex flex-col gap-1 w-52">
              <label htmlFor="status-servico-nfse-tempo" className={labelCls}>Tempo</label>
              <input id="status-servico-nfse-tempo" type="text" className={inputCls} value={status.tempo} readOnly />
            </div>
            <div className="flex flex-col gap-1 w-52">
              <label htmlFor="status-servico-nfse-retorno" className={labelCls}>Retorno</label>
              <input id="status-servico-nfse-retorno" type="text" className={inputCls} value={status.retorno} readOnly />
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="status-servico-nfse-observacao" className={labelCls}>Observação</label>
            <input id="status-servico-nfse-observacao" type="text" className={inputCls} value={status.observacao} readOnly />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="status-servico-nfse-parametros" className={labelCls}>Parâmetros</label>
            <textarea id="status-servico-nfse-parametros" className={textareaCls + " min-h-[140px]"} value={status.parametros} readOnly />
          </div>
        </div>
      </div>
    </div>
  );
}
