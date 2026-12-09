/*
 * ConexoesAtivasPage — exibe o número de conexões ativas
 * Rota: /tabelas/conexoes-ativas
 * Apenas leitura, sem ações
 */

import React, { useState, useEffect } from "react";
import { Loader2, Wifi } from "lucide-react";
import { api } from '../../../services/api';

const ConexoesAtivasPage: React.FC = () => {
  const [conexoes, setConexoes] = useState<number>(0);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const res = await api.get('/v1/tabelas/conexoes-ativas');
        setConexoes(res.data.conexoes ?? res.data.total ?? 0);
      } catch {
        // mantém 0
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-xl font-bold text-gray-800 dark:text-white">Conexões Ativas</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
          Número de sessões ativas no sistema
        </p>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-6 max-w-sm">
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="animate-spin text-gray-400" size={28} />
          </div>
        ) : (
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-brand-100 dark:bg-brand-900/20 rounded-2xl flex items-center justify-center">
              <Wifi size={24} className="text-brand-600" />
            </div>
            <div>
              <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                Número de conexões ativas
              </p>
              <p className="text-3xl font-bold text-gray-800 dark:text-white mt-0.5">
                {conexoes}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ConexoesAtivasPage;
