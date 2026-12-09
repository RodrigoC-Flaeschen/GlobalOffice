/**
 * Rate limiter simples em memória para endpoints públicos.
 * Limita requisições por IP usando um Map com janela de tempo deslizante.
 *
 * Em produção com múltiplas instâncias, substituir por Redis/Upstash
 * para garantir contagem compartilhada entre processos.
 *
 * Uso:
 *   const allowed = rateLimit(ip, 5, 60 * 60 * 1000); // 5 req/hora
 *   if (!allowed) return 429;
 */

type RateLimitEntry = {
  count: number;
  resetAt: number;
};

const hitMap = new Map<string, RateLimitEntry>();

/**
 * Verifica se o IP pode fazer uma nova requisição dentro da janela de tempo.
 * Retorna true se permitido, false se o limite foi atingido.
 *
 * @param ip        - Endereço IP do cliente
 * @param limit     - Número máximo de requisições por janela
 * @param windowMs  - Duração da janela em milissegundos
 */
export function rateLimit(
  ip: string,
  limit: number = 5,
  windowMs: number = 60 * 60 * 1000
): boolean {
  const now = Date.now();
  const entry = hitMap.get(ip);

  if (!entry || now > entry.resetAt) {
    hitMap.set(ip, { count: 1, resetAt: now + windowMs });
    return true;
  }

  if (entry.count >= limit) {
    return false;
  }

  entry.count += 1;
  return true;
}
