/**
 * Route Handler para receber e processar o formulário de contato.
 * Fluxo: rate limit → parse → honeypot check → validação Zod → envio de e-mail.
 * Retorna JSON { ok: true } em sucesso ou { ok: false, errors } em falha.
 */

import { NextResponse } from "next/server";
import { contactSchema } from "@/lib/contact-schema";
import { sendContactEmail } from "@/lib/mailer";
import { rateLimit } from "@/lib/rate-limit";

/** Limite de 5 requisições por IP por hora para o endpoint de contato. */
const RATE_LIMIT = 5;
const RATE_WINDOW_MS = 60 * 60 * 1000; // 1 hora

export async function POST(request: Request) {
  // Rate limiting por IP — proteção contra inundação do canal comercial
  const forwardedFor = request.headers.get("x-forwarded-for");
  const ip = forwardedFor?.split(",")[0]?.trim() ?? "unknown";

  if (!rateLimit(ip, RATE_LIMIT, RATE_WINDOW_MS)) {
    return NextResponse.json(
      { ok: false, errors: { general: "Muitas tentativas. Aguarde um momento antes de tentar novamente." } },
      { status: 429 }
    );
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, errors: { general: "Payload inválido." } },
      { status: 400 }
    );
  }

  // Verifica honeypot — se preenchido, descarta silenciosamente (responde 200 para não sinalizar bots)
  if (
    typeof body === "object" &&
    body !== null &&
    "website" in body &&
    typeof (body as Record<string, unknown>).website === "string" &&
    ((body as Record<string, unknown>).website as string).length > 0
  ) {
    return NextResponse.json({ ok: true });
  }

  // Valida com Zod
  const result = contactSchema.safeParse(body);

  if (!result.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of result.error.issues) {
      const field = issue.path[0];
      if (typeof field === "string" && !fieldErrors[field]) {
        fieldErrors[field] = issue.message;
      }
    }
    return NextResponse.json(
      { ok: false, errors: fieldErrors },
      { status: 400 }
    );
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { website: _honeypot, ...emailData } = result.data;

  try {
    await sendContactEmail(emailData);
    return NextResponse.json({ ok: true });
  } catch (error) {
    // Log genérico sem expor PII
    console.error("[api/contato] Falha ao enviar e-mail:", (error as Error).message);
    return NextResponse.json(
      { ok: false, errors: { general: "Erro ao enviar a mensagem. Tente novamente." } },
      { status: 500 }
    );
  }
}
