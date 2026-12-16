/*
 * Gerar petição: preenchimento do documento padronizado (modelo do Editor de Documentos)
 * com os dados do cliente, do processo, do devedor e do acordo. Funções puras, cobertas
 * por peticao.spec.ts.
 */
import { valorPorExtenso } from 'src/common/utils/extenso';

/** Variáveis que viram HTML pronto (tabelas): não passam pelo escape. */
export const VARIAVEIS_HTML = [
  'TABELA_DIVIDA',
  'TABELA_PARCELAS_ACORDO',
] as const;

const escapar = (s: string) =>
  s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

/**
 * Troca cada {VARIAVEL} conhecida pelo valor (vazio quando não há dado). Variáveis que
 * este gerador não conhece ficam como estão, para a pessoa ver o que faltou.
 */
export function preencherModelo(
  html: string,
  valores: Record<string, string | null | undefined>,
): string {
  return html.replace(/\{([A-Z_]+)\}/g, (inteiro, nome: string) => {
    if (!(nome in valores)) return inteiro;
    const v = valores[nome] ?? '';
    return (VARIAVEIS_HTML as readonly string[]).includes(nome)
      ? v
      : escapar(v);
  });
}

export const dinheiro = (v: number) =>
  v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/** AAAA-MM-DD → DD/MM/AAAA. */
export const dataBr = (iso: string | null | undefined) =>
  iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '';

const MESES = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];
/** AAAA-MM-DD → "16 de dezembro de 2026". */
export const dataExtenso = (iso: string) =>
  `${Number(iso.slice(8, 10))} de ${MESES[Number(iso.slice(5, 7)) - 1]} de ${iso.slice(0, 4)}`;

export const valorEExtenso = (v: number | null | undefined) =>
  v === null || v === undefined
    ? { valor: '', extenso: '' }
    : { valor: dinheiro(v), extenso: valorPorExtenso(v) };

/** Endereço numa linha: "Rua X, 10, apto 2 - Centro - Brasília/DF - CEP 70000-000". */
export function enderecoEmLinha(p: {
  endereco?: string | null;
  numero?: string | null;
  complemento?: string | null;
  bairro?: string | null;
  cidade?: string | null;
  uf?: string | null;
  cep?: string | null;
}): string {
  const rua = [p.endereco, p.numero, p.complemento].filter(Boolean).join(', ');
  const cidade = [p.cidade, p.uf].filter(Boolean).join('/');
  return [rua, p.bairro, cidade, p.cep ? `CEP ${p.cep}` : '']
    .filter(Boolean)
    .join(' - ');
}

/** Tabela simples para o documento (bordas finas, cabeçalho em negrito). */
export function tabelaHtml(cabecalho: string[], linhas: string[][]): string {
  if (!linhas.length) return '';
  const td = 'style="border:1px solid #999;padding:4px 8px"';
  const th = `<tr>${cabecalho.map((c) => `<th ${td}>${escapar(c)}</th>`).join('')}</tr>`;
  const corpo = linhas
    .map(
      (l) =>
        `<tr>${l.map((c) => `<td ${td}>${escapar(c)}</td>`).join('')}</tr>`,
    )
    .join('');
  return `<table style="border-collapse:collapse">${th}${corpo}</table>`;
}
