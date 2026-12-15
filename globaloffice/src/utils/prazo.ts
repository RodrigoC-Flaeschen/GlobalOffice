/** Prazos: quantos dias faltam e em que faixa do semáforo o prazo está. */

export type FaixaPrazo = "vencido" | "hoje" | "semana" | "futuro";

/** Dias entre hoje e o prazo (negativo = já passou). Datas "aaaa-mm-dd", sem fuso. */
export function diasAtePrazo(prazo: string, hoje: Date = new Date()): number {
  const [a, m, d] = prazo.slice(0, 10).split("-").map(Number);
  const alvo = Date.UTC(a, m - 1, d);
  const base = Date.UTC(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  return Math.round((alvo - base) / 86_400_000);
}

export function faixaDoPrazo(dias: number): FaixaPrazo {
  if (dias < 0) return "vencido";
  if (dias === 0) return "hoje";
  if (dias <= 7) return "semana";
  return "futuro";
}

/** Texto do semáforo: sempre diz a situação em palavras, nunca só pela cor. */
export function textoDoPrazo(dias: number): string {
  if (dias < -1) return `Vencido há ${-dias} dias`;
  if (dias === -1) return "Venceu ontem";
  if (dias === 0) return "Vence hoje";
  if (dias === 1) return "Vence amanhã";
  if (dias <= 7) return `Vence em ${dias} dias`;
  return "No prazo";
}
