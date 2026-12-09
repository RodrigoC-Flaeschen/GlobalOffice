import { useState } from "react";
import {
  inputCls,
  labelCls,
  btnPrimaryCls,
} from "../../../styles/form";
import { useToast } from "../../../hooks/useToast";
import { Toast } from "../../../components/common/Toast";

export default function ConfigBoletosPage() {
  const [form, setForm] = useState({
    banco: "",
    agencia: "",
    conta: "",
    carteira: "",
    convenio: "",
    cedente: "",
    cnpjCedente: "",
    instrucao1: "",
    instrucao2: "",
  });

  const { toast, showToast } = useToast();

  const set = (field: keyof typeof form, value: string) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      <h1 className="text-2xl font-bold text-gray-800 dark:text-white">Configuração de Boletos</h1>

      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Banco</label>
            <input
              type="text"
              className={inputCls}
              placeholder="Ex: 001 — Banco do Brasil"
              value={form.banco}
              onChange={(e) => set("banco", e.target.value)}
            />
          </div>
          <div>
            <label className={labelCls}>Agência</label>
            <input
              type="text"
              className={inputCls}
              placeholder="Ex: 1234-5"
              value={form.agencia}
              onChange={(e) => set("agencia", e.target.value)}
            />
          </div>
          <div>
            <label className={labelCls}>Conta</label>
            <input
              type="text"
              className={inputCls}
              placeholder="Ex: 12345-6"
              value={form.conta}
              onChange={(e) => set("conta", e.target.value)}
            />
          </div>
          <div>
            <label className={labelCls}>Carteira</label>
            <input
              type="text"
              className={inputCls}
              placeholder="Ex: 17"
              value={form.carteira}
              onChange={(e) => set("carteira", e.target.value)}
            />
          </div>
          <div>
            <label className={labelCls}>Convênio</label>
            <input
              type="text"
              className={inputCls}
              placeholder="Número do convênio"
              value={form.convenio}
              onChange={(e) => set("convenio", e.target.value)}
            />
          </div>
          <div>
            <label className={labelCls}>Cedente</label>
            <input
              type="text"
              className={inputCls}
              placeholder="Nome do cedente"
              value={form.cedente}
              onChange={(e) => set("cedente", e.target.value)}
            />
          </div>
          <div>
            <label className={labelCls}>CNPJ Cedente</label>
            <input
              type="text"
              className={inputCls}
              placeholder="00.000.000/0001-00"
              value={form.cnpjCedente}
              onChange={(e) => set("cnpjCedente", e.target.value)}
            />
          </div>
          <div>
            <label className={labelCls}>Instrução 1</label>
            <input
              type="text"
              className={inputCls}
              placeholder="Ex: Multa de 2% após vencimento"
              value={form.instrucao1}
              onChange={(e) => set("instrucao1", e.target.value)}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls}>Instrução 2</label>
            <input
              type="text"
              className={inputCls}
              placeholder="Ex: Cobrar juros de 0,033% ao dia"
              value={form.instrucao2}
              onChange={(e) => set("instrucao2", e.target.value)}
            />
          </div>
        </div>

        <div className="flex justify-end mt-6 pt-4 border-t border-gray-100 dark:border-gray-700">
          <button
            className={btnPrimaryCls}
            onClick={() => showToast("success", "Funcionalidade em desenvolvimento")}
          >
            Salvar Configurações
          </button>
        </div>
      </div>
    </div>
  );
}
