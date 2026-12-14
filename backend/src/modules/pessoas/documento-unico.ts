import { formatCpfCnpj, onlyDigits } from '../tenants/tenant-provisioning.service';

/**
 * Regras do CPF/CNPJ no cadastro de pessoas.
 *
 * Dentro de um mesmo cliente (tenant) não pode haver duas pessoas com o mesmo CPF/CNPJ.
 * A comparação é feita só com os números, então "123.456.789-09" e "12345678909" são o
 * mesmo documento. Clientes diferentes podem ter a mesma pessoa cadastrada.
 */

/** Nome do índice único criado pela migration 139 (usado para reconhecer o erro do banco). */
export const INDICE_DOCUMENTO_UNICO = 'uq_pessoas_tenant_documento';

/**
 * Lê o CPF/CNPJ que veio da tela (aceita os campos cpfCnpj, cpf ou cnpj) e devolve:
 * - undefined: o campo não foi enviado (numa alteração, mantém o que já está gravado);
 * - null: o campo veio vazio;
 * - o documento com a máscara padrão (CPF 000.000.000-00, CNPJ 00.000.000/0000-00).
 */
export function lerDocumento(body: Record<string, unknown>): string | null | undefined {
  const bruto = body.cpfCnpj || (body.tipo === 'pj' ? body.cnpj : body.cpf);
  if (bruto === undefined) {
    if (!('cpfCnpj' in body) && !('cpf' in body) && !('cnpj' in body)) return undefined;
    return null;
  }
  const digitos = onlyDigits(typeof bruto === 'string' ? bruto : String(bruto ?? ''));
  return digitos ? formatCpfCnpj(digitos) : null;
}

export interface PessoaComMesmoDocumento {
  id: number;
  nome: string;
  ativo: boolean;
  cpfCnpj: string | null;
}

/** Mensagem mostrada na tela quando o CPF/CNPJ já pertence a outra pessoa do cliente. */
export function mensagemDocumentoDuplicado(p: PessoaComMesmoDocumento): string {
  const tipo = onlyDigits(p.cpfCnpj).length > 11 ? 'CNPJ' : 'CPF';
  const base = `Este ${tipo} já está cadastrado para "${p.nome}" (código ${p.id}).`;
  return p.ativo
    ? `${base} Abra esse cadastro em vez de criar outro.`
    : `${base} O cadastro está desativado: reative-o em vez de criar outro.`;
}

/** Diz se o erro do banco é a violação do índice único de CPF/CNPJ. */
export function isErroDocumentoDuplicado(err: unknown): boolean {
  const e = err as { code?: string; constraint?: string; driverError?: { code?: string; constraint?: string } };
  const code = e?.code ?? e?.driverError?.code;
  const constraint = e?.constraint ?? e?.driverError?.constraint;
  return code === '23505' && constraint === INDICE_DOCUMENTO_UNICO;
}
