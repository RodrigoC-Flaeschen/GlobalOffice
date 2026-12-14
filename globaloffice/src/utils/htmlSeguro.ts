/*
 * HTML montado com dados digitados por usuários (nomes, observações, modelos de
 * documento) passa por aqui antes de aparecer na tela ou na impressão. Remove scripts,
 * eventos (onerror, onclick...) e links "javascript:", mantendo o layout (tags e estilos).
 * Assim um nome como <img src=x onerror=...> não vira código rodando com o login de quem abre.
 */
import DOMPurify from "dompurify";

/** Documento completo (prévias e impressões em iframe). */
export function htmlSeguro(html: string | null | undefined): string {
  const limpo = DOMPurify.sanitize(html ?? "", { WHOLE_DOCUMENT: true, ADD_TAGS: ["style"] }) as string;
  // O DOMPurify tira o <!DOCTYPE>; sem ele o navegador muda o jeito de desenhar a impressão.
  return /^\s*<!doctype/i.test(html ?? "") ? `<!DOCTYPE html>${limpo}` : limpo;
}

/** Trecho de HTML (modelos de documento exibidos dentro da página). */
export function htmlSeguroTrecho(html: string | null | undefined): string {
  return DOMPurify.sanitize(html ?? "", { ADD_TAGS: ["style"] }) as string;
}

/** Texto comum que vai dentro de um HTML montado à mão. */
export function escapeHtml(v: unknown): string {
  return String(v ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string,
  );
}
