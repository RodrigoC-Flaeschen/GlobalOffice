/*
 * Regras da audiência que não dependem do banco (testadas em regras.spec.ts).
 */

export interface DatasAudiencia {
  data: string;
  dataAr?: string | null;
  realizadaPorId?: string | null;
}

/** Devolve o motivo de recusa, ou null se as datas estão certas. */
export function conferirDatas(a: DatasAudiencia, hoje: string): string | null {
  if (a.dataAr && a.dataAr > a.data)
    return 'A data do AR não pode ser depois da data da audiência.';
  if (a.realizadaPorId && a.data > hoje)
    return 'Só dá para informar quem realizou depois da data da audiência.';
  return null;
}

/** Testemunhas sem linhas em branco e sem repetir o mesmo nome. */
export function limparTestemunhas<
  T extends { nome: string; email?: string | null; telefone?: string | null },
>(lista: T[]): T[] {
  const vistos = new Set<string>();
  return lista
    .map((t) => ({ ...t, nome: t.nome.trim() }))
    .filter((t) => {
      const chave = t.nome.toLowerCase();
      if (!chave || vistos.has(chave)) return false;
      vistos.add(chave);
      return true;
    });
}
