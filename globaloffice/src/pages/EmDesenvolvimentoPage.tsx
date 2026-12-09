import { useNavigate, useLocation } from "react-router";
import { Construction, ArrowLeft } from "lucide-react";

export default function EmDesenvolvimentoPage() {
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] px-6 text-center">
      <div className="w-20 h-20 rounded-full bg-brand-50 dark:bg-brand-900/20 flex items-center justify-center mb-6">
        <Construction size={40} className="text-brand-500" />
      </div>

      <h2 className="text-2xl font-bold text-gray-800 dark:text-white mb-3">
        Tela em Desenvolvimento
      </h2>

      <p className="text-gray-500 dark:text-gray-400 max-w-md mb-2">
        Esta funcionalidade está sendo desenvolvida e em breve estará disponível para você.
      </p>

      <p className="text-xs text-gray-400 dark:text-gray-600 mb-8 font-mono">
        {location.pathname}
      </p>

      <button
        onClick={() => navigate(-1)}
        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-brand-600 text-white text-sm font-medium hover:bg-brand-700 transition"
      >
        <ArrowLeft size={16} />
        Voltar
      </button>
    </div>
  );
}
