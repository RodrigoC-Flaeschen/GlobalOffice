/* Aviso por e-mail de andamentos, prazos e audiências: dados do formulário e mensagem do resultado. */

/** Quem mais pode ser avisado, além dos advogados e do gestor do processo. */
export type ExtraAviso = "executor" | "advogadoDesignado" | "cliente";
export const ROTULOS_EXTRA: Record<ExtraAviso, string> = {
  executor: "Executor responsável",
  advogadoDesignado: "Advogado designado",
  cliente: "Cliente",
};

export interface Aviso extends Record<ExtraAviso, boolean> { advogados: boolean; gestor: boolean; email: string }
export const AVISO_VAZIO: Aviso = { advogados: false, gestor: false, executor: false, advogadoDesignado: false, cliente: false, email: "" };

export interface ResultadoAviso { enviadoPara: string[]; emAndamento?: boolean; erro?: string }

/** Corpo do aviso para a API, ou undefined se ninguém foi marcado. */
export const avisoParaServidor = (a: Aviso, extras: readonly ExtraAviso[] = []) => {
  const email = a.email.trim();
  if (!a.advogados && !a.gestor && !extras.some((k) => a[k]) && !email) return undefined;
  return {
    advogados: a.advogados,
    gestor: a.gestor,
    ...Object.fromEntries(extras.map((k) => [k, a[k]])),
    email: email || null,
  };
};

/** Texto do toast depois do envio. */
export const mensagemAviso = (r: ResultadoAviso | undefined): { tipo: "success" | "error"; texto: string } | null => {
  if (!r) return null;
  if (r.erro) return { tipo: "error", texto: r.erro };
  if (!r.enviadoPara.length) return { tipo: "error", texto: "Ninguém para avisar: os marcados não têm e-mail cadastrado." };
  const n = r.enviadoPara.length;
  return { tipo: "success", texto: `${r.emAndamento ? "Aviso sendo enviado" : "Aviso enviado"} para ${n} ${n === 1 ? "pessoa" : "pessoas"}.` };
};
