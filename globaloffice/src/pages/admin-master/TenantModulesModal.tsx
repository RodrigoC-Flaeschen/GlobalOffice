/*
 * TenantModulesModal for GlobalOffice
 * Allows master admin to enable/disable modules for a specific tenant
 */

import React, { useState, useEffect } from "react";
import { X, Check, Loader2 } from "lucide-react";
import { tenantsService } from "../../services/tenants.service";
import { getErrorMessage } from "../../services/api";

const ALL_MODULES = [
  { code: "cadastros", label: "Cadastros" },
  { code: "juridico", label: "Jurídico" },
  { code: "financeiro", label: "Financeiro" },
  { code: "administrativo", label: "Administrativo" },
  { code: "tabelas", label: "Tabelas" },
  { code: "whatsapp", label: "WhatsApp" },
  { code: "ia", label: "Inteligência Artificial" },
];

interface Props {
  tenantId: string;
  tenantName: string;
  onClose: () => void;
}

export const TenantModulesModal: React.FC<Props> = ({ tenantId, tenantName, onClose }) => {
  const [activeModules, setActiveModules] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    tenantsService
      .getModules(tenantId)
      .then((modules: any[]) => {
        setActiveModules(
          new Set(modules.filter((m) => m.isActive).map((m) => m.moduleCode))
        );
      })
      .catch((err) => {
        setError(getErrorMessage(err) || "Erro ao carregar módulos. Tente novamente.");
      })
      .finally(() => setIsLoading(false));
  }, [tenantId]);

  const toggleModule = (code: string) => {
    setActiveModules((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  };

  const handleSave = async () => {
    setIsSaving(true);
    setError("");
    try {
      await tenantsService.updateModules(tenantId, Array.from(activeModules));
      onClose();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-gray-800 rounded-2xl w-full max-w-md shadow-xl">
        <div className="flex items-center justify-between p-6 border-b border-gray-100 dark:border-gray-700">
          <div>
            <h2 className="text-lg font-semibold text-gray-800 dark:text-white">
              Módulos do Cliente
            </h2>
            <p className="text-sm text-gray-500 dark:text-gray-400">{tenantName}</p>
          </div>
          <button aria-label="Fechar"
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
          >
            <X size={20} />
          </button>
        </div>

        <div className="p-6">
          {error && (
            <div className="bg-red-50 dark:bg-red-900/20 text-red-600 text-sm rounded-lg p-3 mb-4">
              {error}
            </div>
          )}
          {isLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="animate-spin text-gray-400" size={24} />
            </div>
          ) : (
            <div className="space-y-2">
              {ALL_MODULES.map((m) => (
                <label
                  key={m.code}
                  className="flex items-center gap-3 p-3 rounded-xl cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700 transition"
                >
                  <div
                    className={`w-5 h-5 rounded flex items-center justify-center border-2 transition flex-shrink-0
                      ${
                        activeModules.has(m.code)
                          ? "bg-brand-600 border-brand-600"
                          : "border-gray-300 dark:border-gray-600"
                      }`}
                    onClick={() => toggleModule(m.code)}
                  >
                    {activeModules.has(m.code) && <Check size={12} className="text-white" />}
                  </div>
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={activeModules.has(m.code)}
                    onChange={() => toggleModule(m.code)}
                  />
                  <span className="text-sm text-gray-700 dark:text-gray-300">{m.label}</span>
                </label>
              ))}
            </div>
          )}
        </div>

        <div className="flex gap-3 p-6 border-t border-gray-100 dark:border-gray-700">
          <button
            onClick={onClose}
            className="flex-1 py-2 px-4 border border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700 transition text-sm font-medium"
          >
            Cancelar
          </button>
          <button
            onClick={handleSave}
            disabled={isSaving || isLoading}
            className="flex-1 py-2 px-4 bg-brand-600 hover:bg-brand-700 disabled:bg-brand-400 text-white rounded-xl transition text-sm font-medium flex items-center justify-center gap-2"
          >
            {isSaving && <Loader2 size={16} className="animate-spin" />}
            Gravar
          </button>
        </div>
      </div>
    </div>
  );
};
