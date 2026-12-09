/*
 * Marcações J/F/A (e W) dos menus genéricos, salvas na tela "Menu do Sistema"
 * (sistema_configs, chave 'menu-sistema').
 *
 * Nos menus genéricos (Cadastros, Tabelas, Configurações), cada item só aparece para o
 * cliente que contratou pelo menos um dos módulos marcados nele. Esta função é usada pelo
 * menu e pelo ModuleGuard, para que o menu e a API sigam a mesma regra.
 */
export const MENU_SISTEMA_CHAVE = 'menu-sistema';

/** Seções genéricas: itens filtrados pelas marcações. */
export const SECOES_COM_MARCACAO = [
  'cadastros',
  'tabelas',
  'configuracoes',
] as const;

interface ItemSalvo {
  key?: string;
  sistemas?: unknown;
}

/** Módulos marcados (J/F/A/W) nos itens informados, juntando todas as seções genéricas. */
export function modulosMarcados(
  config: Record<string, unknown> | null | undefined,
  itemKeys: string[],
): string[] {
  if (!config || itemKeys.length === 0) return [];
  const resultado = new Set<string>();
  for (const secao of SECOES_COM_MARCACAO) {
    const itens = config[secao];
    if (!Array.isArray(itens)) continue;
    for (const item of itens as ItemSalvo[]) {
      if (!item?.key || !itemKeys.includes(item.key)) continue;
      if (!Array.isArray(item.sistemas)) continue;
      for (const s of item.sistemas)
        if (typeof s === 'string') resultado.add(s);
    }
  }
  return [...resultado];
}
