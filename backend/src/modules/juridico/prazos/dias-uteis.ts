/*
 * Contagem de prazo em dias úteis (CPC, arts. 219, 220 e 224).
 *
 * - Exclui o dia do começo e inclui o do vencimento.
 * - Não contam: sábado, domingo, feriados do calendário (Registro de Eventos, globais da
 *   Qualidata e os do próprio escritório) e o recesso forense de 20/12 a 20/01.
 * - Feriados móveis (Carnaval, Sexta-feira Santa, Páscoa, Corpus Christi) são calculados
 *   para cada ano a partir da Páscoa, porque o calendário guarda só o dia do ano atual.
 *
 * Datas sempre no formato AAAA-MM-DD, calculadas em UTC para não depender do fuso.
 */

export interface EventoCalendario {
  dia: string | null; // DD/MM
  evento: string | null;
}

/** Feriados móveis: distância em dias até a Páscoa. */
const MOVEIS: Record<string, number> = {
  'Carnaval (Segunda-feira)': -48,
  'Carnaval (Terça-feira)': -47,
  'Sexta-feira Santa': -2,
  Páscoa: 0,
  'Corpus Christi': 60,
};

const DIA_MS = 86_400_000;

function paraData(iso: string): Date {
  const [a, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d));
}

function paraIso(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function somarDias(iso: string, dias: number): string {
  return paraIso(new Date(paraData(iso).getTime() + dias * DIA_MS));
}

/** Domingo de Páscoa do ano (algoritmo de Meeus/Jones/Butcher). */
export function pascoa(ano: number): string {
  const a = ano % 19;
  const b = Math.floor(ano / 100);
  const c = ano % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31);
  const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return `${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
}

/** Recesso forense: de 20 de dezembro a 20 de janeiro (CPC, art. 220). */
export function emRecesso(iso: string): boolean {
  const mmdd = iso.slice(5);
  return mmdd >= '12-20' || mmdd <= '01-20';
}

/**
 * Monta a função que diz se um dia é útil, a partir dos eventos do calendário.
 * Os anos são calculados quando aparecem, então serve para qualquer período.
 */
export function calendarioForense(
  eventos: EventoCalendario[],
): (iso: string) => boolean {
  const fixos = new Set<string>(); // MM-DD
  const moveis = new Set<number>();
  for (const e of eventos) {
    const nome = (e.evento ?? '').trim();
    if (nome in MOVEIS) {
      moveis.add(MOVEIS[nome]);
      continue;
    }
    const m = /^(\d{2})\/(\d{2})$/.exec((e.dia ?? '').trim());
    if (m) fixos.add(`${m[2]}-${m[1]}`);
  }
  const porAno = new Map<number, Set<string>>();
  const moveisDoAno = (ano: number) => {
    let s = porAno.get(ano);
    if (!s) {
      const p = pascoa(ano);
      s = new Set([...moveis].map((delta) => somarDias(p, delta)));
      porAno.set(ano, s);
    }
    return s;
  };
  return (iso: string) => {
    const semana = paraData(iso).getUTCDay();
    if (semana === 0 || semana === 6) return false;
    if (emRecesso(iso)) return false;
    if (fixos.has(iso.slice(5))) return false;
    return !moveisDoAno(Number(iso.slice(0, 4))).has(iso);
  };
}

/**
 * Prazo fatal: a partir da data inicial (excluída), conta `dias` dias úteis.
 * Com 0 dias, o prazo é o próprio dia, ou o próximo dia útil se ele não for útil.
 */
export function somarDiasUteis(
  inicio: string,
  dias: number,
  ehUtil: (iso: string) => boolean,
): string {
  let atual = inicio;
  if (dias <= 0) {
    while (!ehUtil(atual)) atual = somarDias(atual, 1);
    return atual;
  }
  let contados = 0;
  while (contados < dias) {
    atual = somarDias(atual, 1);
    if (ehUtil(atual)) contados++;
  }
  return atual;
}
