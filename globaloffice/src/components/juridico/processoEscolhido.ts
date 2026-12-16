/* Processo escolhido nas telas de andamentos e prazos (lido do endereço ?processoId=). */
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { api } from "../../services/api";
import { dados, type Processo } from "../../pages/juridico/processos/processos";

export interface ProcessoEscolhido {
  id: number;
  pasta: string | null;
  numero: string | null;
  cliente: string | null;
  adverso: string | null;
}

const principal = (p: Processo, polo: "cliente" | "contraria") =>
  p.partes.find((x) => x.polo === polo && x.principal)?.pessoa?.nome ?? null;

/** Pasta, número e partes principais de um processo. */
export async function carregarProcessoEscolhido(id: number): Promise<ProcessoEscolhido> {
  const p = dados<Processo>(await api.get(`/v1/juridico/processos/${id}`));
  return { id: p.id, pasta: p.pasta, numero: p.numero, cliente: principal(p, "cliente"), adverso: principal(p, "contraria") };
}

/** Processo escolhido (lido do endereço) e a função que troca a escolha. */
export function useProcessoDaUrl() {
  const [params, setParams] = useSearchParams();
  const id = Number(params.get("processoId")) || null;
  const [processo, setProcesso] = useState<ProcessoEscolhido | null>(null);
  const [erro, setErro] = useState(false);

  useEffect(() => {
    if (!id) { setProcesso(null); return; }
    if (processo?.id === id) return;
    setErro(false);
    carregarProcessoEscolhido(id)
      .then(setProcesso)
      .catch(() => { setProcesso(null); setErro(true); });
  }, [id, processo?.id]);

  const escolher = (novo: number | null) =>
    setParams((p) => {
      const n = new URLSearchParams(p);
      if (novo) n.set("processoId", String(novo)); else n.delete("processoId");
      n.delete("pagina");
      return n;
    }, { replace: true });

  return { id, processo, erro, escolher };
}

export const nomeProcesso = (p: { id: number; pasta: string | null; numero: string | null }) =>
  p.pasta || p.numero || `#${p.id}`;

