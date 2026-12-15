import { useState } from "react";
import {
  inputCls,
  labelCls,
  textareaCls,
  btnPrimaryCls,
} from "../../../styles/form";
import { useToast } from "../../../hooks/useToast";
import { Toast } from "../../../components/common/Toast";

export default function ConfigCobrancaPage() {
  const [form, setForm] = useState({
    diasNotificacaoAntes: "",
    diasCobrancaApos: "",
    jurosDia: "",
    multa: "",
    textoEmail: "",
    textoWhatsapp: "",
  });

  const { toast, showToast } = useToast();

  const set = (field: keyof typeof form, value: string) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      <h1 className="text-xl font-bold text-gray-800 dark:text-white">Configuração de Cobrança</h1>

      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="config-cobranca-dias-para-notificacao-antes-do" className={labelCls}>Dias para notificação antes do vencimento</label>
            <input id="config-cobranca-dias-para-notificacao-antes-do"
              type="number"
              min="0"
              className={inputCls}
              placeholder="Ex: 3"
              value={form.diasNotificacaoAntes}
              onChange={(e) => set("diasNotificacaoAntes", e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="config-cobranca-dias-para-cobranca-apos-vencim" className={labelCls}>Dias para cobrança após vencimento</label>
            <input id="config-cobranca-dias-para-cobranca-apos-vencim"
              type="number"
              min="0"
              className={inputCls}
              placeholder="Ex: 1"
              value={form.diasCobrancaApos}
              onChange={(e) => set("diasCobrancaApos", e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="config-cobranca-juros-ao-dia" className={labelCls}>Juros ao dia (%)</label>
            <input id="config-cobranca-juros-ao-dia"
              type="number"
              min="0"
              step="0.001"
              className={inputCls}
              placeholder="Ex: 0,033"
              value={form.jurosDia}
              onChange={(e) => set("jurosDia", e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="config-cobranca-multa" className={labelCls}>Multa (%)</label>
            <input id="config-cobranca-multa"
              type="number"
              min="0"
              step="0.01"
              className={inputCls}
              placeholder="Ex: 2,00"
              value={form.multa}
              onChange={(e) => set("multa", e.target.value)}
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="config-cobranca-texto-padrao-e-mail" className={labelCls}>Texto padrão — E-mail</label>
            <textarea id="config-cobranca-texto-padrao-e-mail"
              className={textareaCls}
              placeholder="Prezado(a) {nome}, informamos que a fatura de valor {valor} vence em {vencimento}..."
              value={form.textoEmail}
              onChange={(e) => set("textoEmail", e.target.value)}
              rows={4}
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="config-cobranca-texto-padrao-whatsapp" className={labelCls}>Texto padrão — WhatsApp</label>
            <textarea id="config-cobranca-texto-padrao-whatsapp"
              className={textareaCls}
              placeholder="Olá {nome}! Sua fatura de R$ {valor} vence em {vencimento}. Acesse o link para pagar: {link}"
              value={form.textoWhatsapp}
              onChange={(e) => set("textoWhatsapp", e.target.value)}
              rows={3}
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
