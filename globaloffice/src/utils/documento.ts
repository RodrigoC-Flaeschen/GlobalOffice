import { validarCnpj, validarCpf } from "../styles/form";

/**
 * Confere CPF ou CNPJ digitado e devolve a mensagem para mostrar embaixo do campo
 * (ou null quando está certo ou vazio). Campo vazio não é erro: quem é obrigatório
 * confere à parte.
 */
export function erroDocumento(valor: string | null | undefined, tipo: "cpf" | "cnpj" | "auto" = "auto"): string | null {
  const digitos = (valor ?? "").replace(/\D/g, "");
  if (!digitos) return null;
  const qual = tipo === "auto" ? (digitos.length > 11 ? "cnpj" : "cpf") : tipo;
  if (qual === "cpf") {
    if (digitos.length !== 11) return "CPF incompleto. Ele tem 11 números.";
    return validarCpf(digitos) ? null : "CPF inválido. Confira os números.";
  }
  if (digitos.length !== 14) return "CNPJ incompleto. Ele tem 14 números.";
  return validarCnpj(digitos) ? null : "CNPJ inválido. Confira os números.";
}

/**
 * Procura o mesmo CPF/CNPJ numa lista já carregada na tela (ex.: empresas, escritórios)
 * e devolve "Este CNPJ já está cadastrado para …", dizendo quem já usa.
 */
export function documentoRepetidoNaLista<T extends { id?: number | string | null }>(
  lista: T[],
  valor: string | null | undefined,
  documentoDe: (item: T) => string | null | undefined,
  nomeDe: (item: T) => string,
  ignorarId?: number | string | null,
): string | null {
  const digitos = (valor ?? "").replace(/\D/g, "");
  if (digitos.length !== 11 && digitos.length !== 14) return null;
  const outro = lista.find(
    (item) => item.id !== ignorarId && (documentoDe(item) ?? "").replace(/\D/g, "") === digitos,
  );
  if (!outro) return null;
  const tipo = digitos.length === 11 ? "CPF" : "CNPJ";
  return `Este ${tipo} já está cadastrado para ${nomeDe(outro)}.`;
}
