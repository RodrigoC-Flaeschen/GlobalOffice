/**
 * Wrapper de envio de e-mail para o formulário de contato.
 * Usa Nodemailer quando as variáveis SMTP estão configuradas.
 * Em produção sem SMTP, lança erro imediatamente (não descarta silenciosamente).
 * Em desenvolvimento sem SMTP, loga apenas metadados não-sensíveis.
 *
 * Este módulo é SOMENTE server-side. Nunca importe em um client component.
 */

import nodemailer from "nodemailer";
import type { ContactFormData } from "./contact-schema";

type MailPayload = Omit<ContactFormData, "website">;

/**
 * Envia o e-mail de contato para o endereço comercial da Qualidata.
 * Lança um Error apenas em falha de envio quando SMTP está configurado.
 */
export async function sendContactEmail(data: MailPayload): Promise<void> {
  const smtpHost = process.env.SMTP_HOST;
  const smtpPort = parseInt(process.env.SMTP_PORT || "587", 10);
  const smtpUser = process.env.SMTP_USER;
  const smtpPass = process.env.SMTP_PASS;
  const smtpFrom =
    process.env.SMTP_FROM || "Site Qualidata <no-reply@qualidatainformatica.com.br>";
  const contactTo =
    process.env.CONTACT_TO || "comercial@qualidatainformatica.com.br";

  const subject = `Novo contato pelo site — ${data.empresa}`;
  const textBody = [
    `Nome: ${data.nome}`,
    `E-mail: ${data.email}`,
    `Telefone: ${data.telefone}`,
    `Empresa / Escritório: ${data.empresa}`,
    ``,
    `Mensagem:`,
    data.mensagem,
  ].join("\n");

  const htmlBody = `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;color:#222;">
      <div style="background:#0D1B3E;padding:24px 32px;border-radius:8px 8px 0 0;">
        <h2 style="color:#fff;margin:0;font-size:20px;">Novo contato pelo site</h2>
        <p style="color:#a3c4f5;margin:4px 0 0;font-size:14px;">Qualidata Informática</p>
      </div>
      <div style="border:1px solid #e5e7eb;border-top:none;padding:24px 32px;border-radius:0 0 8px 8px;">
        <table style="width:100%;border-collapse:collapse;">
          <tr>
            <td style="padding:8px 0;font-weight:bold;color:#0D1B3E;width:160px;">Nome:</td>
            <td style="padding:8px 0;color:#374151;">${escapeHtml(data.nome)}</td>
          </tr>
          <tr>
            <td style="padding:8px 0;font-weight:bold;color:#0D1B3E;">E-mail:</td>
            <td style="padding:8px 0;color:#374151;">
              <a href="mailto:${escapeHtml(data.email)}" style="color:#1E6FD9;">${escapeHtml(data.email)}</a>
            </td>
          </tr>
          <tr>
            <td style="padding:8px 0;font-weight:bold;color:#0D1B3E;">Telefone:</td>
            <td style="padding:8px 0;color:#374151;">${escapeHtml(data.telefone)}</td>
          </tr>
          <tr>
            <td style="padding:8px 0;font-weight:bold;color:#0D1B3E;">Empresa / Escritório:</td>
            <td style="padding:8px 0;color:#374151;">${escapeHtml(data.empresa)}</td>
          </tr>
        </table>
        <hr style="border:none;border-top:1px solid #e5e7eb;margin:16px 0;" />
        <p style="font-weight:bold;color:#0D1B3E;margin-bottom:8px;">Mensagem:</p>
        <p style="color:#374151;white-space:pre-wrap;margin:0;">${escapeHtml(data.mensagem)}</p>
      </div>
    </div>
  `;

  // Sem SMTP configurado: comportamento difere entre produção e desenvolvimento
  if (!smtpHost || !smtpUser || !smtpPass) {
    if (process.env.NODE_ENV === "production") {
      // Em produção sem SMTP: falha explicitamente para que o route handler retorne 500
      // e o time operacional seja alertado — nunca descartar silenciosamente.
      throw new Error("SMTP não configurado em produção. Configure SMTP_HOST, SMTP_USER e SMTP_PASS.");
    }
    // Em desenvolvimento: loga apenas metadados não-sensíveis (sem PII)
    console.warn("[mailer:dev] SMTP não configurado — e-mail não enviado (fallback de desenvolvimento).");
    console.warn(`[mailer:dev] Destinatário: ${contactTo} | Assunto: ${subject}`);
    // Não logamos nome, e-mail, telefone, empresa ou mensagem do visitante
    return;
  }

  // SMTP configurado: usa Nodemailer
  const transporter = nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort,
    secure: smtpPort === 465,
    auth: { user: smtpUser, pass: smtpPass },
  });

  await transporter.sendMail({
    from: smtpFrom,
    to: contactTo,
    replyTo: data.email,
    subject,
    text: textBody,
    html: htmlBody,
  });
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
