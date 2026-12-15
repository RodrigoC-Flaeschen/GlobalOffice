import type { MenuResponse } from "../types/menu.types";

/** Uma tela do menu, com o caminho de grupos até ela ("Financeiro › Receitas"). */
export interface TelaDoMenu {
  rotulo: string;
  caminho: string;
  trilha: string;
}

/** Todas as telas que o usuário pode abrir, na ordem do menu. */
export function telasDoMenu(menu: MenuResponse | null): TelaDoMenu[] {
  if (!menu) return [];
  const telas: TelaDoMenu[] = [];
  const vistos = new Set<string>();
  const add = (rotulo: string, caminho: string | undefined, trilha: string) => {
    if (!caminho || vistos.has(caminho)) return;
    vistos.add(caminho);
    telas.push({ rotulo, caminho, trilha });
  };
  for (const item of menu.items) {
    add(item.label, item.path, "");
    for (const filho of item.children ?? []) add(filho.label, filho.path, item.label);
    for (const grupo of item.subGroups ?? []) {
      for (const filho of grupo.children) add(filho.label, filho.path, `${item.label} › ${grupo.label}`);
    }
    for (const entrada of item.entries ?? []) {
      if (entrada.type === "link") add(entrada.label, entrada.path, item.label);
      else for (const filho of entrada.children) add(filho.label, filho.path, `${item.label} › ${entrada.label}`);
    }
  }
  return telas;
}

/** Texto sem acento e em minúsculas, para buscar "contabil" e achar "Contábil". */
export function normalizar(texto: string): string {
  return texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}
