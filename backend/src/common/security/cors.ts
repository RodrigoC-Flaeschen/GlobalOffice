/*
 * CORS: só endereços exatos podem chamar a API pelo navegador com cookies.
 * Antes qualquer subdomínio *.devmania.ai era aceito (inclusive em http).
 */
/** Endereços (origens) que podem chamar a API pelo navegador com cookies. */
export function allowedCorsOrigins(env: NodeJS.ProcessEnv): string[] {
  const extra = (env.CORS_ORIGINS ?? '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  const dev =
    env.NODE_ENV === 'production'
      ? []
      : ['http://localhost:5173', 'http://localhost:5174'];
  return [...dev, env.FRONTEND_URL, ...extra].filter(Boolean) as string[];
}

/** Rotas sem login chamadas pelo site do cliente (formulário de contato → lead no CRM). */
export function rotaDeFormularioPublico(url: string | undefined): boolean {
  return /^\/api\/v\d+\/crm\/entrada\/[a-z-]+\/?(\?|$)/.test(url ?? '');
}
