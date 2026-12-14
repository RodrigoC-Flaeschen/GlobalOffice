/*
 * Acessibilidade automática dos formulários.
 *
 * Muitas telas escrevem o rótulo e o campo lado a lado, sem ligar um ao outro:
 *   <label>Nome</label>
 *   <input ... />
 * Para quem usa leitor de tela, o campo fica "sem nome"; e clicar no rótulo não leva ao
 * campo. Este módulo observa a página e liga cada rótulo solto ao campo dele (for/id),
 * sem mudar nada no visual. Telas novas devem ligar o rótulo no próprio código
 * (htmlFor/id); aqui é a rede de segurança para as telas existentes.
 */

const CAMPOS = 'input:not([type="hidden"]), select, textarea';
let contador = 0;

function campoUnico(el: Element | null): HTMLElement | null {
  if (!el) return null;
  if (el.matches(CAMPOS)) return el as HTMLElement;
  const dentro = el.querySelectorAll<HTMLElement>(CAMPOS);
  return dentro.length === 1 ? dentro[0] : null;
}

/** Acha o campo de um rótulo solto: o vizinho logo depois ou o único campo do grupo. */
export function campoDoRotulo(label: HTMLLabelElement): HTMLElement | null {
  if (label.querySelector(CAMPOS)) return null; // o campo está dentro do rótulo: já ligado
  const vizinho = campoUnico(label.nextElementSibling);
  if (vizinho) return vizinho;
  const grupo = label.parentElement;
  if (!grupo || grupo.querySelectorAll('label').length !== 1) return null;
  return campoUnico(grupo);
}

/** Liga os rótulos soltos de `raiz` aos seus campos. Devolve quantos ligou. */
export function ligarRotulos(raiz: ParentNode = document): number {
  let ligados = 0;
  raiz.querySelectorAll<HTMLLabelElement>('label:not([for])').forEach((label) => {
    const campo = campoDoRotulo(label);
    if (!campo) return;
    if (!campo.id) campo.id = `go-campo-${++contador}`;
    label.htmlFor = campo.id;
    ligados++;
  });
  return ligados;
}

/** Começa a observar a página (chamado uma vez, na inicialização). */
export function iniciarAcessibilidade(): () => void {
  if (typeof window === 'undefined' || typeof MutationObserver === 'undefined') return () => {};
  let agendado = false;
  const rodar = () => {
    agendado = false;
    ligarRotulos(document);
  };
  const observer = new MutationObserver(() => {
    if (agendado) return;
    agendado = true;
    requestAnimationFrame(rodar);
  });
  observer.observe(document.body, { childList: true, subtree: true });
  rodar();
  return () => observer.disconnect();
}
