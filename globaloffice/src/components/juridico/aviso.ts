/* Aviso por e-mail de andamentos e prazos: dados do formulário e mensagem do resultado. */

export interface Aviso { advogados: boolean; gestor: boolean; executor: boolean; email: string }
export const AVISO_VAZIO: Aviso = { advogados: false, gestor: false, executor: false, email: "" };

export interface ResultadoAviso { enviadoPara: string[]; emAndamento?: boolean; erro?: string }

/** Corpo do aviso para a API, ou undefined se ninguém foi marcado. */
export const avisoParaServidor = (a: Aviso, comExecutor: boolean) => {
  const email = a.email.trim();
  if (!a.advogados && !a.gestor && !(comExecutor && a.executor) && !email) return undefined;
  return { advogados: a.advogados, gestor: a.gestor, ...(comExecutor ? { executor: a.executor } : {}), email: email || null };
};

/** Texto do toast depois do envio. */
export const mensagemAviso = (r: ResultadoAviso | undefined): { tipo: "success" | "error"; texto: string } | null => {
  if (!r) return null;
  if (r.erro) return { tipo: "error", texto: r.erro };
  if (!r.enviadoPara.length) return { tipo: "error", texto: "Ninguém para avisar: os marcados não têm e-mail cadastrado." };
  const n = r.enviadoPara.length;
  return { tipo: "success", texto: `${r.emAndamento ? "Aviso sendo enviado" : "Aviso enviado"} para ${n} ${n === 1 ? "pessoa" : "pessoas"}.` };
};

