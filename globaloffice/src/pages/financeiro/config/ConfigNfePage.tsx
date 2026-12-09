import { useState } from "react";
import {
  inputCls,
  labelCls,
  selectCls,
  btnPrimaryCls,
} from "../../../styles/form";
import { useToast } from "../../../hooks/useToast";
import { Toast } from "../../../components/common/Toast";

export default function ConfigNfePage() {
  const [form, setForm] = useState({
    ambiente: "producao",
    serie: "",
    proximoNumero: "",
    cnpjEmissor: "",
    regimeTributario: "simples",
    csosn: "",
    cfopPadrao: "",
  });

  const { toast, showToast } = useToast();

  const set = (field: keyof typeof form, value: string) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      <h1 className="text-2xl font-bold text-gray-800 dark:text-white">Configuração de NF-e</h1>

      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Ambiente</label>
            <select
              className={selectCls}
              value={form.ambiente}
              onChange={(e) => set("ambiente", e.target.value)}
            >
              <option value="producao">Produção</option>
              <option value="homologacao">Homologação</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Série</label>
            <input
              type="text"
              className={inputCls}
              placeholder="Ex: 1"
              value={form.serie}
              onChange={(e) => set("serie", e.target.value)}
            />
          </div>
          <div>
            <label className={labelCls}>Próximo Número</label>
            <input
              type="text"
              className={inputCls}
              placeholder="Ex: 100"
              value={form.proximoNumero}
              onChange={(e) => set("proximoNumero", e.target.value)}
            />
          </div>
          <div>
            <label className={labelCls}>CNPJ Emissor</label>
            <input
              type="text"
              className={inputCls}
              placeholder="00.000.000/0001-00"
              value={form.cnpjEmissor}
              onChange={(e) => set("cnpjEmissor", e.target.value)}
            />
          </div>
          <div>
            <label className={labelCls}>Regime Tributário</label>
            <select
              className={selectCls}
              value={form.regimeTributario}
              onChange={(e) => set("regimeTributario", e.target.value)}
            >
              <option value="simples">Simples Nacional</option>
              <option value="lucro_presumido">Lucro Presumido</option>
              <option value="lucro_real">Lucro Real</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>CSOSN</label>
            <input
              type="text"
              className={inputCls}
              placeholder="Ex: 102"
              value={form.csosn}
              onChange={(e) => set("csosn", e.target.value)}
            />
          </div>
          <div>
            <label className={labelCls}>CFOP Padrão</label>
            <input
              type="text"
              className={inputCls}
              placeholder="Ex: 5102"
              value={form.cfopPadrao}
              onChange={(e) => set("cfopPadrao", e.target.value)}
            />
          </div>
        </div>

        <div className="flex justify-end mt-6 pt-4 border-t border-gray-100 dark:border-gray-700">
          <button
            className={btnPrimaryCls}
            onClick={() => showToast("success", "Funcionalidade em desenvolvimento")}
          >
            Salvar
          </button>
        </div>
      </div>
    </div>
  );
}
