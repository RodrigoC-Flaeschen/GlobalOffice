import { useState } from "react";
import {
  inputCls,
  labelCls,
  selectCls,
  btnPrimaryCls,
} from "../../../styles/form";
import { useToast } from "../../../hooks/useToast";
import { Toast } from "../../../components/common/Toast";

export default function ConfigNfsePage() {
  const [form, setForm] = useState({
    municipio: "",
    ambiente: "producao",
    usuarioWebservice: "",
    senhaWebservice: "",
    serieRps: "",
    proximoNumeroRps: "",
    aliquotaIss: "",
    codigoServico: "",
  });

  const { toast, showToast } = useToast();

  const set = (field: keyof typeof form, value: string) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      <h1 className="text-xl font-bold text-gray-800 dark:text-white">Configuração de NFS-e</h1>

      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="config-nfse-municipio" className={labelCls}>Município</label>
            <input id="config-nfse-municipio"
              type="text"
              className={inputCls}
              placeholder="Nome do município"
              value={form.municipio}
              onChange={(e) => set("municipio", e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="config-nfse-ambiente" className={labelCls}>Ambiente</label>
            <select id="config-nfse-ambiente"
              className={selectCls}
              value={form.ambiente}
              onChange={(e) => set("ambiente", e.target.value)}
            >
              <option value="producao">Produção</option>
              <option value="homologacao">Homologação</option>
            </select>
          </div>
          <div>
            <label htmlFor="config-nfse-usuario-webservice" className={labelCls}>Usuário Webservice</label>
            <input id="config-nfse-usuario-webservice"
              type="text"
              className={inputCls}
              placeholder="Usuário de acesso ao webservice"
              value={form.usuarioWebservice}
              onChange={(e) => set("usuarioWebservice", e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="config-nfse-senha-webservice" className={labelCls}>Senha Webservice</label>
            <input id="config-nfse-senha-webservice"
              type="password"
              className={inputCls}
              placeholder="••••••••"
              value={form.senhaWebservice}
              onChange={(e) => set("senhaWebservice", e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="config-nfse-serie-rps" className={labelCls}>Série RPS</label>
            <input id="config-nfse-serie-rps"
              type="text"
              className={inputCls}
              placeholder="Ex: 1"
              value={form.serieRps}
              onChange={(e) => set("serieRps", e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="config-nfse-proximo-numero-rps" className={labelCls}>Próximo Número RPS</label>
            <input id="config-nfse-proximo-numero-rps"
              type="text"
              className={inputCls}
              placeholder="Ex: 1"
              value={form.proximoNumeroRps}
              onChange={(e) => set("proximoNumeroRps", e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="config-nfse-aliquota-iss" className={labelCls}>Alíquota ISS (%)</label>
            <input id="config-nfse-aliquota-iss"
              type="number"
              min="0"
              max="100"
              step="0.01"
              className={inputCls}
              placeholder="Ex: 2,00"
              value={form.aliquotaIss}
              onChange={(e) => set("aliquotaIss", e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="config-nfse-codigo-servico" className={labelCls}>Código Serviço</label>
            <input id="config-nfse-codigo-servico"
              type="text"
              className={inputCls}
              placeholder="Ex: 1.01"
              value={form.codigoServico}
              onChange={(e) => set("codigoServico", e.target.value)}
            />
          </div>
        </div>

        <div className="flex justify-end mt-6 pt-4 border-t border-gray-100 dark:border-gray-700">
          <button
            className={btnPrimaryCls}
            onClick={() => showToast("success", "Funcionalidade em desenvolvimento")}
          >
            Gravar
          </button>
        </div>
      </div>
    </div>
  );
}
