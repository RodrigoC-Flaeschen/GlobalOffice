/*
 * Autenticacao2FAPage — configuração de autenticação em 2 fatores
 * Rota: /tabelas/autenticacao-2fa
 */

import React, { useState, useEffect } from "react";
import { Loader2, ShieldCheck } from "lucide-react";
import { api } from '../../../services/api';

const Autenticacao2FAPage: React.FC = () => {
  const [habilitado, setHabilitado] = useState<"nao" | "sim">("nao");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const res = await api.get('/v1/tabelas/autenticacao-2fa');
        setHabilitado(res.data.data?.habilitado ? "sim" : "nao");
      } catch {
        // mantém padrão
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const handleConfirm = async () => {
    setSaving(true);
    setSuccessMsg("");
    setErrorMsg("");
    try {
      await api.post('/v1/tabelas/autenticacao-2fa', { habilitado: habilitado === "sim" });
      setSuccessMsg("Configuração salva com sucesso!");
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.message || "Erro ao salvar. Tente novamente.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-xl font-bold text-gray-800 dark:text-white">
          Autenticação em 2 Fatores — 2AF
        </h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
          Configure a autenticação em dois fatores para os usuários do sistema
        </p>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-6 max-w-lg">
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="animate-spin text-gray-400" size={28} />
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 bg-brand-100 dark:bg-brand-900/20 rounded-xl flex items-center justify-center">
                <ShieldCheck size={20} className="text-brand-600" />
              </div>
              <div>
                <p className="text-sm font-semibold text-gray-700 dark:text-gray-300">
                  Habilitar a utilização do 2AF
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Selecione se deseja habilitar a autenticação em dois fatores
                </p>
              </div>
            </div>

            <div className="flex gap-4">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="habilitado"
                  value="nao"
                  checked={habilitado === "nao"}
                  onChange={() => setHabilitado("nao")}
                  className="w-4 h-4 text-brand-600 focus:ring-brand-500"
                />
                <span className="text-sm text-gray-700 dark:text-gray-300 font-medium">Não</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="habilitado"
                  value="sim"
                  checked={habilitado === "sim"}
                  onChange={() => setHabilitado("sim")}
                  className="w-4 h-4 text-brand-600 focus:ring-brand-500"
                />
                <span className="text-sm text-gray-700 dark:text-gray-300 font-medium">Sim</span>
              </label>
            </div>

            {successMsg && (
              <div className="bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 text-sm rounded-xl p-3">
                {successMsg}
              </div>
            )}
            {errorMsg && (
              <div className="bg-red-50 dark:bg-red-900/20 text-red-600 text-sm rounded-xl p-3">
                {errorMsg}
              </div>
            )}

            <button
              onClick={handleConfirm}
              disabled={saving}
              className="flex items-center gap-2 px-6 py-2.5 bg-brand-600 hover:bg-brand-700 disabled:bg-brand-400 text-white rounded-xl transition text-sm font-medium"
            >
              {saving && <Loader2 size={16} className="animate-spin" />}
              Confirmar
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default Autenticacao2FAPage;
