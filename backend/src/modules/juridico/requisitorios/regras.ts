/*
 * Regras dos requisitórios (RPV / precatórios): tipos, situações e os grupos dos
 * contadores do topo da tela. Funções puras, cobertas por regras.spec.ts.
 *
 * Grupos (os contadores funcionam como filtro):
 *   em-aberto      sem baixa e não cancelado/suspenso
 *   disponivel     sem baixa e disponível para levantamento (ou com alvará)
 *   sem-noticias   em aberto e sem mudança de situação há mais de DIAS_SEM_NOTICIAS dias
 *   baixados       com baixa (valor levantado)
 *   cancelados     sem baixa, cancelado ou suspenso
 *   todos
 */
export const TIPOS_REQUISITORIO = [
  'rpv',
  'precatorio',
  'alvara',
  'a-definir',
] as const;
export type TipoRequisitorio = (typeof TIPOS_REQUISITORIO)[number];

export const SITUACOES_REQUISITORIO = [
  'expedicao-determinada',
  'expedido',
  'enviado-tribunal',
  'retificado',
  'suspenso',
  'disponivel',
  'alvara',
  'cancelado',
] as const;
export type SituacaoRequisitorio = (typeof SITUACOES_REQUISITORIO)[number];

export const NOMES_SITUACAO: Record<SituacaoRequisitorio, string> = {
  'expedicao-determinada': 'Expedição determinada',
  expedido: 'Expedido',
  'enviado-tribunal': 'Enviado ao tribunal',
  retificado: 'Retificado',
  suspenso: 'Suspenso',
  disponivel: 'Disponível para levantamento',
  alvara: 'Alvará',
  cancelado: 'Cancelado',
};

export const NOMES_TIPO: Record<TipoRequisitorio, string> = {
  rpv: 'RPV',
  precatorio: 'Precatório',
  alvara: 'Alvará',
  'a-definir': 'A definir',
};

export const GRUPOS = [
  'em-aberto',
  'disponivel',
  'sem-noticias',
  'baixados',
  'cancelados',
  'todos',
] as const;
export type GrupoRequisitorio = (typeof GRUPOS)[number];

/** Dias sem mudança de situação para o requisitório contar como "sem notícias". */
export const DIAS_SEM_NOTICIAS = 90;

const PARADOS: SituacaoRequisitorio[] = ['cancelado', 'suspenso'];
const DISPONIVEIS: SituacaoRequisitorio[] = ['disponivel', 'alvara'];

/** Data (AAAA-MM-DD) menos N dias. */
export function diasAntes(iso: string, dias: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - dias);
  return d.toISOString().slice(0, 10);
}

/** Em quais grupos o requisitório entra (fora "todos", que vale para todos). */
export function gruposDoRequisitorio(
  r: {
    situacao: SituacaoRequisitorio;
    dataSituacao: string;
    dataBaixa: string | null;
  },
  hoje: string,
): GrupoRequisitorio[] {
  if (r.dataBaixa) return ['baixados'];
  if (PARADOS.includes(r.situacao)) return ['cancelados'];
  const g: GrupoRequisitorio[] = ['em-aberto'];
  if (DISPONIVEIS.includes(r.situacao)) g.push('disponivel');
  if (r.dataSituacao < diasAntes(hoje, DIAS_SEM_NOTICIAS))
    g.push('sem-noticias');
  return g;
}

/**
 * O mesmo critério em SQL, para a lista e os contadores. `hoje` é o parâmetro com a
 * data de hoje (ex.: '$1'); `r` é o apelido da tabela.
 */
export function sqlDoGrupo(grupo: GrupoRequisitorio, hoje: string): string {
  const aberto = `r.data_baixa IS NULL AND r.situacao NOT IN ('cancelado', 'suspenso')`;
  switch (grupo) {
    case 'em-aberto':
      return aberto;
    case 'disponivel':
      return `r.data_baixa IS NULL AND r.situacao IN ('disponivel', 'alvara')`;
    case 'sem-noticias':
      return `${aberto} AND r.data_situacao < (${hoje}::date - ${DIAS_SEM_NOTICIAS})`;
    case 'baixados':
      return 'r.data_baixa IS NOT NULL';
    case 'cancelados':
      return `r.data_baixa IS NULL AND r.situacao IN ('cancelado', 'suspenso')`;
    default:
      return 'true';
  }
}
