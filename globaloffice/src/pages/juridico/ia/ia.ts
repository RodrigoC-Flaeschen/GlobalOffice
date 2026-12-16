/*
 * IA no Jurídico: lista das IAs com chave cadastrada pela Qualidata. Sem o recurso
 * "Anamnese IA" contratado a API responde 403 e as telas escondem os botões de IA.
 */
import { useEffect, useState } from "react";
import { api } from "../../../services/api";
import { dados } from "../processos/processos";

export interface Ia { provedor: string; nome: string }

/** Prazo sugerido pela IA, com o prazo fatal já calculado pela API. */
export interface PrazoSugerido {
  descricao: string;
  dias: number;
  contagem: "uteis" | "corridos";
  fundamento: string | null;
  prazoFatal: string;
}

/** IAs disponíveis; null enquanto carrega ou quando a IA não foi contratada. */
export function useIas(): Ia[] | null {
  const [ias, setIas] = useState<Ia[] | null>(null);
  useEffect(() => {
    let vivo = true;
    api.get("/v1/juridico/anamnese/ias")
      .then((r) => { if (vivo) setIas(dados<Ia[]>(r)); })
      .catch(() => { if (vivo) setIas(null); });
    return () => { vivo = false; };
  }, []);
  return ias;
}
