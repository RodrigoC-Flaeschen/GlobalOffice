/*
 * Leitor simples de arquivos OFX (extrato bancário).
 * O formato OFX é baseado em tags estilo SGML (não fecha todas as tags),
 * então a leitura é feita com expressões regulares em vez de um parser de XML.
 */

export interface OfxTransacao {
  data: string; // YYYY-MM-DD
  descricao: string;
  valor: number;
  fitid: string | null;
  numeroDocumento: string | null;
}

export interface OfxResultado {
  banco: string | null;
  agencia: string | null;
  conta: string | null;
  transacoes: OfxTransacao[];
}

/*
 * A maioria dos bancos brasileiros gera o OFX em Windows-1252/ISO-8859-1
 * (o cabeçalho do arquivo costuma dizer CHARSET:1252), não em UTF-8. Lendo
 * como UTF-8 direto, acentos como "Á", "É", "Ç" viram caracteres estranhos
 * ("F◔CIL" em vez de "FÁCIL"). Aqui a gente olha o cabeçalho do arquivo
 * (que é sempre texto simples em ASCII) para decidir a codificação certa.
 */
export function decodeOfxBuffer(buffer: Buffer): string {
  const cabecalho = buffer.subarray(0, 300).toString('ascii');
  const utf8Declarado = /ENCODING:UTF-8|CHARSET:UTF-8/i.test(cabecalho);
  return buffer.toString(utf8Declarado ? 'utf-8' : 'latin1');
}

function extrairTag(bloco: string, tag: string): string | null {
  const m = bloco.match(new RegExp(`<${tag}>\\s*([^\\r\\n<]*)`, 'i'));
  return m ? m[1].trim() : null;
}

function parseDataOfx(v: string | null): string | null {
  if (!v) return null;
  const m = v.match(/^(\d{4})(\d{2})(\d{2})/);
  if (!m) return null;
  return `${m[1]}-${m[2]}-${m[3]}`;
}

export function parseOfx(conteudo: string): OfxResultado {
  const bancoBloco = conteudo.match(/<BANKACCTFROM>([\s\S]*?)<\/BANKACCTFROM>/i)?.[1]
    ?? conteudo.match(/<BANKACCTFROM>([\s\S]*?)<STMTTRN>/i)?.[1]
    ?? '';

  const banco = extrairTag(bancoBloco, 'BANKID');
  const agencia = extrairTag(bancoBloco, 'BRANCHID');
  const conta = extrairTag(bancoBloco, 'ACCTID');

  const transacoes: OfxTransacao[] = [];
  const blocos = conteudo.match(/<STMTTRN>([\s\S]*?)<\/STMTTRN>/gi) ?? [];

  for (const bloco of blocos) {
    const data = parseDataOfx(extrairTag(bloco, 'DTPOSTED'));
    const valorStr = extrairTag(bloco, 'TRNAMT');
    const fitid = extrairTag(bloco, 'FITID');
    const nome = extrairTag(bloco, 'NAME');
    const memo = extrairTag(bloco, 'MEMO');
    const numeroDocumento = extrairTag(bloco, 'CHECKNUM') || extrairTag(bloco, 'REFNUM');

    if (!data || !valorStr) continue;

    transacoes.push({
      data,
      descricao: nome || memo || 'Lançamento sem descrição',
      valor: parseFloat(valorStr.replace(',', '.')) || 0,
      fitid,
      numeroDocumento,
    });
  }

  return { banco, agencia, conta, transacoes };
}
