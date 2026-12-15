import { Link } from "react-router";
import GridShape from "../../components/common/GridShape";
import PageMeta from "../../components/common/PageMeta";

/** Endereço inexistente fora do sistema (antes do login). */
export default function NotFound() {
  return (
    <>
      <PageMeta title="Página não encontrada | Global Office" description="Página não encontrada" />
      <div className="relative flex flex-col items-center justify-center min-h-screen p-6 overflow-hidden z-1">
        <GridShape />
        <div className="mx-auto w-full max-w-[242px] text-center sm:max-w-[472px]">
          <img src="/images/error/404.svg" alt="" aria-hidden="true" className="dark:hidden" />
          <img src="/images/error/404-dark.svg" alt="" aria-hidden="true" className="hidden dark:block" />

          <h1 className="mt-10 mb-2 text-xl font-semibold text-gray-800 dark:text-white/90">Página não encontrada</h1>
          <p className="mb-6 text-base text-gray-600 dark:text-gray-400">
            O endereço que você abriu não existe.
          </p>

          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-lg bg-brand-600 px-5 py-3 text-sm font-medium text-white shadow-theme-xs hover:bg-brand-700"
          >
            Ir para a tela de entrada
          </Link>
        </div>
        <p className="absolute text-sm text-center text-gray-500 -translate-x-1/2 bottom-6 left-1/2 dark:text-gray-400">
          &copy; {new Date().getFullYear()} - Qualidata Informática
        </p>
      </div>
    </>
  );
}
