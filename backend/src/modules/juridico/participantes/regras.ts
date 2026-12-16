/*
 * Regras das tarefas vinculadas e dos pré-participantes (sem banco: testadas em regras.spec.ts).
 */

export const PESQUISAS = ['todas', 'parcial', 'exato'] as const;
export type Pesquisa = (typeof PESQUISAS)[number];

/** Minúsculas, sem acento e com um espaço só entre as palavras. */
export const normalizar = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

const escapar = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * O texto da regra aparece no conteúdo? (sem ligar para maiúsculas e acentos)
 *   todas   todas as palavras da regra aparecem, em qualquer ordem
 *   parcial o texto aparece como está, mesmo dentro de outra palavra
 *   exato   o texto aparece como palavra ou frase inteira
 */
export function textoCombina(
  conteudo: string,
  regra: string,
  pesquisa: Pesquisa,
): boolean {
  const c = normalizar(conteudo);
  const r = normalizar(regra);
  if (!r) return false;
  if (pesquisa === 'parcial') return c.includes(r);
  if (pesquisa === 'todas')
    return r.split(' ').every((palavra) => c.includes(palavra));
  return new RegExp(`(^|[^a-z0-9])${escapar(r)}($|[^a-z0-9])`).test(c);
}

/** Pessoa física ou jurídica pelo documento (14 dígitos = CNPJ). */
export const tipoPessoa = (documento: string | null | undefined) =>
  (documento ?? '').replace(/\D/g, '').length === 14 ? 'pj' : 'pf';
