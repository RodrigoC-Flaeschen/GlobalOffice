import { useState } from "react";
import {
  inputCls,
  labelCls,
  selectCls,
  btnPrimaryCls,
} from "../../../styles/form";
import { useToast } from "../../../hooks/useToast";
import { Toast } from "../../../components/common/Toast";

export default function ConfigComissoesPage() {
  const [form, setForm] = useState({
    percentualPadrao: "",
    baseCalculo: "receita_bruta",
    periodoApuracao: "mensal",
  });

  const { toast, showToast } = useToast();

  const set = (field: keyof typeof form, value: string) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      <h1 className="text-2xl font-bold text-gray-800 dark:text-white">Configuração de Comissões</h1>

      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-lg">
          <div>
            <label className={labelCls}>Percentual Padrão (%)</label>
            <input
              type="number"
              min="0"
              max="100"
              step="0.01"
              className={inputCls}
              placeholder="Ex: 5,00"
              value={form.percentualPadrao}
              onChange={(e) => set("percentualPadrao", e.target.value)}
            />
          </div>
          <div>
            <label className={labelCls}>Base de Cálculo</label>
            <select
              className={selectCls}
              value={form.baseCalculo}
              onChange={(e) => set("baseCalculo", e.target.value)}
            >
              <option value="receita_bruta">Receita Bruta</option>
              <option value="receita_liquida">Receita Líquida</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Período de Apuração</label>
            <select
              className={selectCls}
              value={form.periodoApuracao}
              onChange={(e) => set("periodoApuracao", e.target.value)}
            >
              <option value="mensal">Mensal</option>
              <option value="quinzenal">Quinzenal</option>
            </select>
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
