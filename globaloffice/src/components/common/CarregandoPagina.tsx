/*
 * Indicador mostrado enquanto uma tela é baixada pela primeira vez (carregamento sob demanda).
 * Dentro do sistema ocupa só a área do conteúdo: o menu e o cabeçalho continuam na tela.
 */
export function CarregandoPagina({ telaInteira = false }: { telaInteira?: boolean }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={
        telaInteira
          ? "min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900"
          : "flex items-center justify-center py-24"
      }
    >
      <div
        className="animate-spin motion-reduce:animate-none rounded-full h-10 w-10 border-b-2 border-brand-500"
        aria-hidden="true"
      />
      <span className="sr-only">Carregando a tela…</span>
    </div>
  );
}
