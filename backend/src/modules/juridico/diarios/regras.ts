/*
 * Regras das publicações que não dependem do banco (testadas em regras.spec.ts).
 */
import type { StatusPublicacao } from './diarios.entity';

const ORDEM: StatusPublicacao[] = [
  'recente',
  'analisada',
  'conferida',
  'baixada',
];

export interface EtapasPublicacao {
  analisadaEm: Date | null;
  analisadaPor: string | null;
  conferidaEm: Date | null;
  conferidaPor: string | null;
  baixadaEm: Date | null;
  baixadaPor: string | null;
}

/**
 * Leva a publicação para a etapa pedida. O fluxo é Recente → Analisada → Conferida →
 * Baixada: marcar uma etapa adiante preenche as anteriores que ainda estavam em branco
 * (com quem marcou e quando); voltar apaga as etapas posteriores.
 */
export function mudarStatus(
  atual: EtapasPublicacao,
  alvo: StatusPublicacao,
  usuario: string,
  agora: Date,
): EtapasPublicacao & { status: StatusPublicacao } {
  const nivel = ORDEM.indexOf(alvo);
  const etapa = (n: number, em: Date | null, por: string | null) =>
    nivel >= n
      ? { em: em ?? agora, por: em ? por : usuario }
      : { em: null, por: null };
  const a = etapa(1, atual.analisadaEm, atual.analisadaPor);
  const c = etapa(2, atual.conferidaEm, atual.conferidaPor);
  const b = etapa(3, atual.baixadaEm, atual.baixadaPor);
  return {
    status: alvo,
    analisadaEm: a.em,
    analisadaPor: a.por,
    conferidaEm: c.em,
    conferidaPor: c.por,
    baixadaEm: b.em,
    baixadaPor: b.por,
  };
}

/** Rótulo da etapa no histórico de ocorrências. */
export const ROTULO_STATUS: Record<StatusPublicacao, string> = {
  recente: 'Voltou para recentes',
  analisada: 'Marcada como analisada',
  conferida: 'Marcada como conferida',
  baixada: 'Marcada como baixada',
};

/** Só os números do processo (para achar o processo cadastrado pela publicação). */
export function numeroCnj(numero: string | null | undefined): string | null {
  const d = (numero ?? '').replace(/\D/g, '');
  return d.length === 20 ? d : null;
}

/** Lista de chaves sem repetir e sem linhas em branco. */
export function limparChaves(lista: string[] | undefined): string[] {
  const vistos = new Map<string, string>();
  for (const c of lista ?? []) {
    const t = c.trim();
    if (t && !vistos.has(t.toLowerCase())) vistos.set(t.toLowerCase(), t);
  }
  return [...vistos.values()];
}
