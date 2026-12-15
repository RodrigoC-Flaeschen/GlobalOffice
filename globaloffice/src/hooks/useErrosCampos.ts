import { useCallback, useState } from "react";
import { cn } from "../utils";

/** Borda e fundo de destaque do campo com problema. */
export const campoComErroCls =
  "border-error-500 dark:border-error-500 bg-error-50/40 dark:bg-error-500/10 focus:ring-error-500";

type Regras = Record<string, string | false | null | undefined>;

/** Leva o cursor ao campo (marcado com data-campo) e o traz para a vista. */
function focarCampo(campo: string) {
  requestAnimationFrame(() => {
    const el = document.querySelector<HTMLElement>(`[data-campo="${campo}"]`);
    if (!el) return;
    el.focus();
    el.scrollIntoView?.({ block: "center", behavior: "smooth" });
  });
}

/**
 * Erros de preenchimento mostrados junto de cada campo.
 *
 *   const campos = useErrosCampos();
 *   if (!campos.validar({ descricao: !form.descricao.trim() && "Informe a descrição." })) return;
 *
 *   <input {...campos.props("descricao")} className={campos.cls("descricao", inputCls)} ... />
 *   <MensagemCampo campos={campos} nome="descricao" />
 *
 * O campo fica com a borda em destaque, o leitor de tela é avisado, o cursor vai para o
 * primeiro campo com erro e a mensagem some assim que a pessoa corrige.
 */
export function useErrosCampos() {
  const [erros, setErros] = useState<Record<string, string>>({});

  /** Marca um campo com erro e leva o cursor até ele. */
  const marcar = useCallback((campo: string, mensagem: string) => {
    setErros((e) => ({ ...e, [campo]: mensagem }));
    focarCampo(campo);
  }, []);

  /**
   * Marca o erro sem mexer no cursor. Para conferir um campo ao sair dele (ex.: CPF inválido):
   * a pessoa vê o aviso, mas pode seguir preenchendo o resto.
   */
  const avisar = useCallback((campo: string, mensagem: string | null | undefined) => {
    setErros((e) => {
      if (mensagem) return e[campo] === mensagem ? e : { ...e, [campo]: mensagem };
      if (!(campo in e)) return e;
      const { [campo]: _removido, ...resto } = e;
      void _removido;
      return resto;
    });
  }, []);

  /** Confere várias regras de uma vez. Devolve true se está tudo certo. */
  const validar = useCallback((regras: Regras) => {
    const novos: Record<string, string> = {};
    for (const [campo, msg] of Object.entries(regras)) if (msg) novos[campo] = msg;
    setErros(novos);
    const primeiro = Object.keys(novos)[0];
    if (primeiro) focarCampo(primeiro);
    return !primeiro;
  }, []);

  const limpar = useCallback((campo: string) => {
    setErros((e) => {
      if (!(campo in e)) return e;
      const { [campo]: _removido, ...resto } = e;
      void _removido;
      return resto;
    });
  }, []);

  const limparTodos = useCallback(() => setErros({}), []);

  const erro = (campo: string): string | undefined => erros[campo];
  const idErro = (campo: string) => `erro-campo-${campo}`;

  /** Atributos para o <input>/<select>/<textarea>: liga a mensagem ao campo e limpa o erro ao digitar. */
  const props = (campo: string) => ({
    "data-campo": campo,
    "aria-invalid": erros[campo] ? (true as const) : undefined,
    "aria-describedby": erros[campo] ? idErro(campo) : undefined,
    onInput: () => { if (erros[campo]) limpar(campo); },
  });

  /** Classe do campo, com o destaque quando há erro. */
  const cls = (campo: string, base: string) => (erros[campo] ? cn(base, campoComErroCls) : base);

  return { erros, marcar, avisar, validar, limpar, limparTodos, erro, idErro, props, cls };
}

export type ErrosCampos = ReturnType<typeof useErrosCampos>;
