/*
 * Controle de ponto: regras de negócio, sem banco (fáceis de testar).
 *
 * - A grade de horários tem até 3 turnos (entrada e saída), uma tolerância em minutos
 *   e diz se o trabalho extra aos sábados, domingos e feriados é permitido.
 * - Uma batida está "fora da grade" quando cai fora de todos os turnos (com a tolerância)
 *   ou num dia sem expediente em que o trabalho extra não é permitido.
 * - Uma batida está "fora do local" quando passa do raio permitido em volta do escritório.
 * - A folha do dia junta as batidas em pares (entrada/saída) e compara o trabalhado com
 *   o previsto na grade; o turno abonado conta como trabalhado.
 * Datas e horas sempre no horário de Brasília.
 */

export const FUSO = 'America/Sao_Paulo';
export const TURNOS = 3;

export interface Turno {
  entrada: string | null; // 'HH:MM'
  saida: string | null;
}

export interface Grade {
  turnos: Turno[];
  toleranciaMin: number;
  extraSabado: boolean;
  extraDomingo: boolean;
  extraFeriado: boolean;
}

export type RegraFora = 'permite' | 'bloqueia' | 'autorizacao';

export interface LocalPermitido {
  latitude: number | null;
  longitude: number | null;
  raioMetros: number;
}

const HORA = /^([01]\d|2[0-3]):([0-5]\d)$/;

/** 'HH:MM' → minutos desde a meia-noite. */
export function minutos(hora: string): number {
  const m = HORA.exec(hora);
  if (!m) throw new Error(`Hora inválida: ${hora}`);
  return Number(m[1]) * 60 + Number(m[2]);
}

/** Minutos → 'H:MM' (aceita negativo: '-1:05'). */
export function formatarMinutos(total: number): string {
  const sinal = total < 0 ? '-' : '';
  const abs = Math.abs(total);
  return `${sinal}${Math.floor(abs / 60)}:${String(abs % 60).padStart(2, '0')}`;
}

/** Data ('AAAA-MM-DD'), hora ('HH:MM') e dia da semana (0 = domingo) no horário de Brasília. */
export function noHorarioDeBrasilia(d: Date): {
  data: string;
  hora: string;
  diaSemana: number;
} {
  const partes = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: FUSO,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
      weekday: 'short',
    })
      .formatToParts(d)
      .map((p) => [p.type, p.value]),
  );
  const dias = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return {
    data: `${partes.year}-${partes.month}-${partes.day}`,
    hora: `${partes.hour}:${partes.minute}`,
    diaSemana: dias.indexOf(partes.weekday),
  };
}

/** Dia da semana (0 = domingo) de uma data 'AAAA-MM-DD'. */
export function diaDaSemana(data: string): number {
  return new Date(`${data}T12:00:00Z`).getUTCDay();
}

/** Turnos completos (entrada e saída preenchidas) da grade. */
export function turnosValidos(
  grade: Grade,
): { entrada: number; saida: number }[] {
  return grade.turnos
    .filter((t) => t.entrada && t.saida)
    .map((t) => ({ entrada: minutos(t.entrada!), saida: minutos(t.saida!) }));
}

/** Erros da grade (lista vazia = tudo certo). */
export function errosGrade(grade: Grade): string[] {
  const erros: string[] = [];
  if (grade.turnos.length > TURNOS)
    erros.push(`A grade tem no máximo ${TURNOS} turnos.`);
  if (
    !Number.isInteger(grade.toleranciaMin) ||
    grade.toleranciaMin < 0 ||
    grade.toleranciaMin > 120
  ) {
    erros.push('A tolerância deve ficar entre 0 e 120 minutos.');
  }
  let fimAnterior = -1;
  grade.turnos.forEach((t, i) => {
    const n = i + 1;
    if (!t.entrada && !t.saida) return;
    if (!t.entrada || !t.saida) {
      erros.push(`Turno ${n}: informe a entrada e a saída.`);
      return;
    }
    if (!HORA.test(t.entrada) || !HORA.test(t.saida)) {
      erros.push(`Turno ${n}: use horas no formato 08:00.`);
      return;
    }
    const e = minutos(t.entrada);
    const s = minutos(t.saida);
    if (s <= e)
      erros.push(`Turno ${n}: a saída precisa ser depois da entrada.`);
    if (e <= fimAnterior)
      erros.push(`Turno ${n}: começa antes do fim do turno anterior.`);
    fimAnterior = s;
  });
  return erros;
}

/** Dia sem expediente (sábado, domingo ou feriado) em que o trabalho extra é permitido? */
function extraPermitido(
  grade: Grade,
  diaSemana: number,
  feriado: boolean,
): boolean | null {
  if (feriado) return grade.extraFeriado;
  if (diaSemana === 6) return grade.extraSabado;
  if (diaSemana === 0) return grade.extraDomingo;
  return null; // dia útil
}

/** A batida está fora da grade? Sem grade (ou grade sem turnos), nada fica fora. */
export function foraDaGrade(
  grade: Grade | null,
  hora: string,
  diaSemana: number,
  feriado: boolean,
): boolean {
  if (!grade) return false;
  const extra = extraPermitido(grade, diaSemana, feriado);
  if (extra !== null) return !extra;
  const turnos = turnosValidos(grade);
  if (turnos.length === 0) return false;
  const m = minutos(hora);
  const tol = grade.toleranciaMin;
  return !turnos.some((t) => m >= t.entrada - tol && m <= t.saida + tol);
}

/** Distância em metros entre dois pontos (fórmula de haversine). */
export function distanciaMetros(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const rad = (g: number) => (g * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(a));
}

/**
 * A batida está fora do local permitido? Sem local configurado, nada fica fora.
 * Com local configurado, batida sem localização conta como fora.
 */
export function foraDoLocal(
  local: LocalPermitido | null,
  latitude: number | null | undefined,
  longitude: number | null | undefined,
): boolean {
  if (!local || local.latitude == null || local.longitude == null) return false;
  if (latitude == null || longitude == null) return true;
  return (
    distanciaMetros(local.latitude, local.longitude, latitude, longitude) >
    local.raioMetros
  );
}

export interface Decisao {
  situacao: 'valida' | 'pendente';
  motivos: string[];
  bloqueada: boolean;
}

/** O que fazer com a batida, conforme a regra da configuração de ponto. */
export function decidirBatida(
  regra: RegraFora,
  foraGrade: boolean,
  foraLocal: boolean,
): Decisao {
  const motivos: string[] = [];
  if (foraGrade) motivos.push('Fora da grade de horários');
  if (foraLocal) motivos.push('Fora do local permitido');
  if (motivos.length === 0 || regra === 'permite')
    return { situacao: 'valida', motivos, bloqueada: false };
  if (regra === 'bloqueia')
    return { situacao: 'valida', motivos, bloqueada: true };
  return { situacao: 'pendente', motivos, bloqueada: false };
}

/** Minutos previstos no dia: soma dos turnos em dia útil; zero em sábado, domingo e feriado. */
export function previstoNoDia(
  grade: Grade | null,
  diaSemana: number,
  feriado: boolean,
): number {
  if (!grade || feriado || diaSemana === 0 || diaSemana === 6) return 0;
  return turnosValidos(grade).reduce((s, t) => s + (t.saida - t.entrada), 0);
}

/** Minutos de um turno da grade (1 a 3), para o abono. */
export function minutosDoTurno(grade: Grade | null, turno: number): number {
  const t = grade?.turnos[turno - 1];
  if (!t?.entrada || !t?.saida) return 0;
  return minutos(t.saida) - minutos(t.entrada);
}

export interface DiaDaFolha {
  data: string;
  diaSemana: number;
  feriado: boolean;
  /** Pares de batidas: [entrada, saída]; a saída fica nula se faltar a batida. */
  pares: { entrada: string; saida: string | null }[];
  incompleto: boolean;
  trabalhado: number;
  abonado: number;
  previsto: number;
  saldo: number;
  abonos: { turno: number; tipoAbono: string }[];
}

/**
 * Folha de um dia. `horas` são as batidas válidas do dia ('HH:MM'), em qualquer ordem;
 * são juntadas em pares na ordem (entrada, saída, entrada, saída...).
 */
export function montarDia(
  data: string,
  horas: string[],
  grade: Grade | null,
  feriado: boolean,
  abonos: { turno: number; tipoAbono: string }[] = [],
): DiaDaFolha {
  const diaSemana = diaDaSemana(data);
  const ordenadas = [...horas].sort();
  const pares: DiaDaFolha['pares'] = [];
  for (let i = 0; i < ordenadas.length; i += 2) {
    pares.push({ entrada: ordenadas[i], saida: ordenadas[i + 1] ?? null });
  }
  const trabalhado = pares.reduce(
    (s, p) => (p.saida ? s + minutos(p.saida) - minutos(p.entrada) : s),
    0,
  );
  const abonado = abonos.reduce(
    (s, a) => s + minutosDoTurno(grade, a.turno),
    0,
  );
  const previsto = previstoNoDia(grade, diaSemana, feriado);
  return {
    data,
    diaSemana,
    feriado,
    pares,
    incompleto: ordenadas.length % 2 === 1,
    trabalhado,
    abonado,
    previsto,
    saldo: trabalhado + abonado - previsto,
    abonos,
  };
}

/** Datas de um período ('AAAA-MM-DD'), inclusive. */
export function datasDoPeriodo(de: string, ate: string): string[] {
  const datas: string[] = [];
  const d = new Date(`${de}T12:00:00Z`);
  const fim = new Date(`${ate}T12:00:00Z`);
  while (d <= fim) {
    datas.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return datas;
}

/** Feriado cadastrado em Registro de Eventos ('DD/MM')? */
export function ehFeriado(data: string, diasDeFeriado: Set<string>): boolean {
  return diasDeFeriado.has(`${data.slice(8, 10)}/${data.slice(5, 7)}`);
}
