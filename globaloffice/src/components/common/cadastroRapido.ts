/*
 * Apoio ao "+" que cadastra um item de tabela auxiliar sem sair da tela
 * (ver CadastroRapidoTabela.tsx): carga das listas e inclusão do item novo nelas.
 */
import { api } from "../../services/api";

export interface ItemTabela { id: number; descricao: string }

/** Itens já carregados por tipo: várias listas iguais na tela fazem uma só chamada. */
const cache = new Map<string, Promise<ItemTabela[]>>();

/** Itens de uma tabela auxiliar (/v1/tabelas/:tipo), guardados enquanto a página está aberta. */
export function carregarTabela(tipo: string, recarregar = false): Promise<ItemTabela[]> {
  if (recarregar || !cache.has(tipo)) {
    const p = api.get(`/v1/tabelas/${tipo}`).then((r) => {
      const d = r.data?.data ?? r.data;
      return (Array.isArray(d) ? d : []) as ItemTabela[];
    });
    p.catch(() => cache.delete(tipo));
    cache.set(tipo, p);
  }
  return cache.get(tipo)!;
}

/** Junta o item novo à lista, em ordem alfabética, sem repetir. */
export function comItemNovo<T extends { id: number; descricao: string }>(lista: T[], item: T): T[] {
  return [...lista.filter((i) => i.id !== item.id), item].sort((a, b) => a.descricao.localeCompare(b.descricao, "pt-BR"));
}

/** Junta a descrição nova a uma lista de textos, em ordem alfabética, sem repetir. */
export function comTextoNovo(lista: string[], texto: string): string[] {
  return [...lista.filter((t) => t !== texto), texto].sort((a, b) => a.localeCompare(b, "pt-BR"));
}

/** Junta o item novo a uma lista no formato { id, nome } (telas do Financeiro). */
export function comOpcaoNova<T extends { id: number; nome: string }>(lista: T[], item: ItemTabela): { id: number; nome: string }[] {
  return [...lista.filter((o) => o.id !== item.id), { id: item.id, nome: item.descricao }].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}
