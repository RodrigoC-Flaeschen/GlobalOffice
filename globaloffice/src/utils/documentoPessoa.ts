import { api } from '../services/api';

export interface DocumentoRepetido {
  /** Texto curto para mostrar embaixo do campo. */
  curto: string;
  /** Texto completo (de quem é o documento e o que fazer). */
  mensagem: string;
}

/**
 * Pergunta à API se o CPF/CNPJ já está cadastrado para outra pessoa deste cliente.
 * Só consulta quando o documento está completo (11 ou 14 números). Se a consulta falhar,
 * não atrapalha: a API confere de novo ao salvar.
 */
export async function verificarDocumentoRepetido(
  documento: string,
  ignorarId?: number | string | null,
): Promise<DocumentoRepetido | null> {
  const digitos = documento.replace(/\D/g, '');
  if (digitos.length !== 11 && digitos.length !== 14) return null;
  try {
    const res = await api.get('/v1/pessoas/verificar-documento', {
      params: { cpfCnpj: digitos, ...(ignorarId ? { ignorarId } : {}) },
    });
    const r = res.data?.data ?? res.data;
    if (!r?.existe) return null;
    const tipo = digitos.length === 11 ? 'CPF' : 'CNPJ';
    return { curto: `${tipo} já cadastrado`, mensagem: r.mensagem || `Este ${tipo} já está cadastrado.` };
  } catch {
    return null;
  }
}
