/*
 * Tela mostrada para endereços dentro do sistema que não têm tela própria.
 *
 * - Endereço que está no menu do usuário: a tela foi planejada e ainda está sendo
 *   feita → "Tela em desenvolvimento", com o nome dela.
 * - Qualquer outro endereço (link quebrado, digitado errado, tela de módulo não
 *   contratado) → "Página não encontrada", com o caminho de volta ao Início.
 */
import { Link, useLocation, useNavigate } from "react-router";
import { ArrowLeft, Construction, Home, SearchX } from "lucide-react";
import { useMenu } from "../hooks/useMenu";
import { telasDoMenu } from "../utils/menu";
import { CarregandoPagina } from "../components/common/CarregandoPagina";
import PageMeta from "../components/common/PageMeta";

const botaoPrimario =
  "inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-brand-600 text-white text-sm font-medium hover:bg-brand-700 transition";
const botaoSecundario =
  "inline-flex items-center gap-2 px-5 py-2 rounded-lg border border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-300 text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-700 transition";

export default function EmDesenvolvimentoPage() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { menu, isLoading } = useMenu();

  if (isLoading && !menu) return <CarregandoPagina />;

  const caminho = pathname.replace(/\/+$/, "") || "/";
  const tela = telasDoMenu(menu).find((t) => t.caminho === caminho);

  if (tela) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] px-6 text-center">
        <PageMeta title={`${tela.rotulo} | Global Office`} description="Tela em desenvolvimento" />
        <div className="w-20 h-20 rounded-full bg-brand-50 dark:bg-brand-900/20 flex items-center justify-center mb-6">
          <Construction size={40} className="text-brand-500" aria-hidden="true" />
        </div>
        {tela.trilha && <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">{tela.trilha}</p>}
        <h1 className="text-2xl font-bold text-gray-800 dark:text-white mb-3">{tela.rotulo}</h1>
        <p className="text-gray-500 dark:text-gray-400 max-w-md mb-8">
          Esta tela está em desenvolvimento e em breve estará disponível para você.
        </p>
        <button type="button" onClick={() => navigate(-1)} className={botaoPrimario}>
          <ArrowLeft size={16} aria-hidden="true" />
          Voltar
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] px-6 text-center">
      <PageMeta title="Página não encontrada | Global Office" description="Página não encontrada" />
      <div className="w-20 h-20 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center mb-6">
        <SearchX size={40} className="text-gray-400" aria-hidden="true" />
      </div>
      <h1 className="text-2xl font-bold text-gray-800 dark:text-white mb-3">Página não encontrada</h1>
      <p className="text-gray-500 dark:text-gray-400 max-w-md mb-8">
        O endereço que você abriu não existe ou não está liberado para o seu usuário.
        Use o menu ao lado ou volte para o Início.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Link to="/dashboard" className={botaoPrimario}>
          <Home size={16} aria-hidden="true" />
          Ir para o Início
        </Link>
        <button type="button" onClick={() => navigate(-1)} className={botaoSecundario}>
          <ArrowLeft size={16} aria-hidden="true" />
          Voltar
        </button>
      </div>
    </div>
  );
}
