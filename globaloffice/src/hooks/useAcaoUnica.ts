import { useCallback, useRef, useState } from "react";

/**
 * Garante que uma ação de gravar rode uma vez só, mesmo com clique duplo.
 *
 *   const gravacao = useAcaoUnica();
 *   <Botao carregando={gravacao.ocupado} onClick={() => gravacao.executar(async () => { await api.post(...); })}>
 *
 * Enquanto a ação roda, `ocupado` fica true (use para travar o botão) e novos cliques são ignorados.
 */
export function useAcaoUnica() {
  const [ocupado, setOcupado] = useState(false);
  const rodando = useRef(false);

  const executar = useCallback(async <T,>(acao: () => Promise<T> | T): Promise<T | undefined> => {
    if (rodando.current) return undefined;
    rodando.current = true;
    setOcupado(true);
    try {
      return await acao();
    } finally {
      rodando.current = false;
      setOcupado(false);
    }
  }, []);

  return { ocupado, executar };
}
