/*
 * Janela (modal) padrão do Global Office.
 *
 * Toda janela do sistema abre igual: centralizada na tela, com a tela de baixo
 * clareada e levemente desfocada (fundo `modalOverlayCls`). As telas não escrevem
 * fundo nem posição: o `className` passado aqui só ACRESCENTA classes ao fundo padrão.
 * Além do visual:
 *   - a tecla Esc fecha a janela (chama `aoFechar`);
 *   - o Tab fica dentro da janela enquanto ela está aberta;
 *   - ao abrir, o cursor vai para o primeiro campo; ao fechar, volta para onde estava;
 *   - leitores de tela anunciam "janela" com o título (primeiro h2/h3 de dentro);
 *   - a camada é automática: uma janela aberta por cima de outra fica sempre na frente
 *     (escala --z-index-janela em index.css), sem z-index escrito à mão.
 *
 * Uso:
 *   {aberto && (
 *     <Janela aoFechar={fechar}>
 *       <div className={modalBoxCls}>...cabeçalho, conteúdo e rodapé...</div>
 *     </Janela>
 *   )}
 */
import React, { useEffect, useId, useRef, useState } from "react";
import { modalOverlayCls } from "../../styles/form";
import { cn } from "../../utils";

const FOCAVEIS =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
const CAMPOS = 'input:not([disabled]):not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([readonly]), select:not([disabled]), textarea:not([disabled]):not([readonly])';

/** Janelas abertas, da mais antiga para a mais nova: só a de cima reage ao Esc e ao Tab. */
const pilha: symbol[] = [];

function visiveis(raiz: HTMLElement, seletor: string): HTMLElement[] {
  return Array.from(raiz.querySelectorAll<HTMLElement>(seletor)).filter(
    (el) => el.offsetParent !== null || el.getClientRects().length > 0,
  );
}

export interface JanelaProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "role"> {
  /** Fecha a janela. Sem ele, o Esc não faz nada (ex.: janela que exige uma escolha). */
  aoFechar?: () => void;
  /** Nome lido pelo leitor de tela, quando a janela não tem um h2/h3 de título. */
  rotulo?: string;
  children: React.ReactNode;
}

/** Camada da primeira janela; cada janela aberta por cima soma 10. */
const CAMADA_JANELA = 100;

export function Janela({ aoFechar, rotulo, className, children, style, ...resto }: JanelaProps) {
  const ref = useRef<HTMLDivElement>(null);
  // Quantas janelas já estavam abertas quando esta abriu: ela fica na frente de todas.
  const [nivel] = useState(() => pilha.length);
  const idTitulo = useId();
  const aoFecharRef = useRef(aoFechar);
  aoFecharRef.current = aoFechar;

  useEffect(() => {
    const raiz = ref.current;
    if (!raiz) return;
    const eu = Symbol("janela");
    pilha.push(eu);
    const anterior = document.activeElement as HTMLElement | null;

    // Liga o título (primeiro h2/h3) à janela, para o leitor de tela.
    const titulo = raiz.querySelector<HTMLElement>("h1, h2, h3");
    if (titulo && !rotulo) {
      if (!titulo.id) titulo.id = idTitulo;
      raiz.setAttribute("aria-labelledby", titulo.id);
    }

    // Leva o cursor para dentro, se a própria tela já não fez isso (autoFocus).
    if (!raiz.contains(document.activeElement)) {
      const alvo = visiveis(raiz, CAMPOS)[0] ?? visiveis(raiz, FOCAVEIS)[0];
      (alvo ?? raiz).focus({ preventScroll: true });
    }

    const teclas = (e: KeyboardEvent) => {
      if (pilha[pilha.length - 1] !== eu) return;
      if (e.key === "Escape" && aoFecharRef.current) {
        e.stopPropagation();
        aoFecharRef.current();
        return;
      }
      if (e.key !== "Tab") return;
      const itens = visiveis(raiz, FOCAVEIS);
      if (itens.length === 0) {
        e.preventDefault();
        return;
      }
      const primeiro = itens[0];
      const ultimo = itens[itens.length - 1];
      const atual = document.activeElement;
      if (e.shiftKey && (atual === primeiro || !raiz.contains(atual))) {
        e.preventDefault();
        ultimo.focus();
      } else if (!e.shiftKey && (atual === ultimo || !raiz.contains(atual))) {
        e.preventDefault();
        primeiro.focus();
      }
    };
    document.addEventListener("keydown", teclas);

    return () => {
      document.removeEventListener("keydown", teclas);
      const i = pilha.indexOf(eu);
      if (i >= 0) pilha.splice(i, 1);
      if (anterior && document.contains(anterior)) anterior.focus({ preventScroll: true });
    };
    // Só ao abrir e fechar: o conteúdo pode mudar sem reiniciar o foco.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-label={rotulo}
      tabIndex={-1}
      className={cn(modalOverlayCls, className)}
      style={{ ...style, zIndex: CAMADA_JANELA + nivel * 10 }}
      {...resto}
    >
      {children}
    </div>
  );
}

export default Janela;
