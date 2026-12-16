/*
 * Textos que o Jurídico envia à IA fora da Anamnese: análise de uma publicação,
 * situação de um processo e prazos sugeridos a partir de uma publicação.
 * Funções puras, cobertas por textos.spec.ts.
 */

/** Limite do texto da publicação enviado à IA (publicações enormes são cortadas). */
export const LIMITE_PUBLICACAO = 30000;

const BASE = [
  'Você é um assistente jurídico de um escritório de advocacia no Brasil.',
  'Responda em português do Brasil, com base na legislação brasileira.',
  'Use só as informações recebidas; quando faltar algo importante, diga o que falta.',
  'Não invente leis, súmulas, julgados, datas ou números de processo.',
];

export const SISTEMA_PUBLICACAO = [
  ...BASE,
  'Você recebe uma publicação de diário oficial e uma pergunta do advogado sobre ela.',
  'Responda de forma objetiva, organizada por títulos curtos.',
].join(' ');

export const SISTEMA_SITUACAO = [
  ...BASE,
  'Você recebe os dados de um processo, seus últimos andamentos, publicações e prazos.',
  'Explique em linguagem simples em que pé o processo está, o que aconteceu por último,',
  'os próximos passos prováveis e os prazos em aberto que merecem atenção.',
  'Organize a resposta por títulos curtos. O resultado é um resumo para o advogado conferir.',
].join(' ');

export const SISTEMA_PRAZOS = [
  ...BASE,
  'Você recebe uma publicação de diário oficial e deve apontar os prazos processuais que ela abre para o advogado.',
  'Responda SOMENTE com um JSON, sem texto antes ou depois, no formato:',
  '[{"descricao":"Contestação","dias":15,"contagem":"uteis","fundamento":"art. 335 do CPC"}]',
  'contagem é "uteis" para prazos processuais contados em dias úteis e "corridos" para os demais.',
  'Se a publicação não abrir nenhum prazo, responda [].',
].join(' ');

export const PERGUNTA_PADRAO_PUBLICACAO =
  'Resuma esta publicação e diga o que o advogado precisa fazer.';

/** "2026-03-05" → "05/03/2026"; outros valores passam como estão. */
export function dataBr(iso: string | null | undefined): string {
  if (!iso) return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
}

/** Linhas "- Rótulo: valor", só das que têm valor. */
function linhas(pares: [string, string | number | null | undefined][]) {
  return pares
    .filter(([, v]) => v !== null && v !== undefined && String(v).trim() !== '')
    .map(([k, v]) => `- ${k}: ${String(v).trim()}`)
    .join('\n');
}

export interface PublicacaoParaIa {
  dataPublicacao: string;
  diario: string | null;
  orgao: string | null;
  vara: string | null;
  numeroProcesso: string | null;
  cliente: string | null;
  adverso: string | null;
  conteudo: string;
}

/** A publicação como vai para a IA: dados do diário e o texto (cortado se for enorme). */
export function textoPublicacao(p: PublicacaoParaIa): string {
  const texto =
    p.conteudo.length > LIMITE_PUBLICACAO
      ? `${p.conteudo.slice(0, LIMITE_PUBLICACAO)}\n[texto cortado]`
      : p.conteudo;
  return [
    '# Publicação',
    linhas([
      ['Data da publicação', dataBr(p.dataPublicacao)],
      ['Diário', p.diario],
      ['Órgão', p.orgao],
      ['Vara', p.vara],
      ['Processo', p.numeroProcesso],
      ['Nosso cliente', p.cliente],
      ['Parte contrária', p.adverso],
    ]),
    '',
    '## Texto',
    texto,
  ].join('\n');
}

export interface ProcessoParaIa {
  pasta: string | null;
  numero: string | null;
  tipo: string;
  acao: string | null;
  materia: string | null;
  situacao: string | null;
  foro: string | null;
  uf: string | null;
  objeto: string | null;
  cliente: string | null;
  adverso: string | null;
  dataAjuizamento: string | null;
  dataTransitoJulgado: string | null;
  dataEncerramento: string | null;
  valorCausa: string | null;
  andamentos: { data: string; andamento: string; despacho: string | null }[];
  publicacoes: { data: string; texto: string }[];
  prazos: {
    prazoFatal: string;
    compromisso: string | null;
    detalhamento: string | null;
  }[];
}

/** O processo como vai para a IA: cadastro, últimos andamentos, publicações e prazos abertos. */
export function textoProcesso(p: ProcessoParaIa, hoje: string): string {
  const partes = [
    `Data de hoje: ${dataBr(hoje)}`,
    '',
    '# Processo',
    linhas([
      ['Pasta', p.pasta],
      ['Número', p.numero],
      ['Tipo', p.tipo === 'administrativa' ? 'Administrativo' : 'Judicial'],
      ['Ação', p.acao],
      ['Matéria', p.materia],
      ['Situação cadastrada', p.situacao],
      ['Foro', [p.foro, p.uf].filter(Boolean).join(' / ')],
      ['Nosso cliente', p.cliente],
      ['Parte contrária', p.adverso],
      ['Ajuizamento', dataBr(p.dataAjuizamento)],
      ['Trânsito em julgado', dataBr(p.dataTransitoJulgado)],
      ['Encerramento', dataBr(p.dataEncerramento)],
      ['Valor da causa', p.valorCausa ? `R$ ${p.valorCausa}` : null],
      ['Objeto da ação', p.objeto],
    ]),
    '',
    '# Últimos andamentos (do mais recente)',
    p.andamentos.length
      ? p.andamentos
          .map(
            (a) =>
              `- ${dataBr(a.data)}: ${a.andamento}${a.despacho ? ` | Despacho: ${a.despacho}` : ''}`,
          )
          .join('\n')
      : 'Nenhum andamento registrado.',
    '',
    '# Últimas publicações (do mais recente)',
    p.publicacoes.length
      ? p.publicacoes.map((x) => `- ${dataBr(x.data)}: ${x.texto}`).join('\n')
      : 'Nenhuma publicação registrada.',
    '',
    '# Prazos em aberto',
    p.prazos.length
      ? p.prazos
          .map(
            (z) =>
              `- ${dataBr(z.prazoFatal)}: ${[z.compromisso, z.detalhamento].filter(Boolean).join(' - ') || 'sem descrição'}`,
          )
          .join('\n')
      : 'Nenhum prazo em aberto.',
  ];
  return partes.join('\n');
}

export type Contagem = 'uteis' | 'corridos';

export interface PrazoSugerido {
  descricao: string;
  dias: number;
  contagem: Contagem;
  fundamento: string | null;
}

/** Máximo de prazos aproveitados de uma resposta. */
export const MAX_PRAZOS = 5;

/**
 * Lê os prazos da resposta da IA (um JSON, às vezes cercado de texto ou de ```).
 * Itens inválidos são descartados. Devolve null se não houver JSON legível.
 */
export function lerPrazos(resposta: string): PrazoSugerido[] | null {
  const inicio = resposta.indexOf('[');
  const fim = resposta.lastIndexOf(']');
  if (inicio < 0 || fim < inicio) return null;
  let lista: unknown;
  try {
    lista = JSON.parse(resposta.slice(inicio, fim + 1));
  } catch {
    return null;
  }
  if (!Array.isArray(lista)) return null;
  const prazos: PrazoSugerido[] = [];
  for (const item of lista) {
    if (!item || typeof item !== 'object') continue;
    const x = item as Record<string, unknown>;
    const descricao =
      typeof x.descricao === 'string' ? x.descricao.trim().slice(0, 200) : '';
    const dias = Number(x.dias);
    if (!descricao || !Number.isInteger(dias) || dias < 1 || dias > 365)
      continue;
    const fundamento =
      typeof x.fundamento === 'string' && x.fundamento.trim()
        ? x.fundamento.trim().slice(0, 300)
        : null;
    prazos.push({
      descricao,
      dias,
      contagem: x.contagem === 'corridos' ? 'corridos' : 'uteis',
      fundamento,
    });
    if (prazos.length === MAX_PRAZOS) break;
  }
  return prazos;
}
