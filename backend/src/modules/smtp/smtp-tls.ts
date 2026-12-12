/*
 * Segurança da conexão com o servidor de e-mail.
 *
 * Por padrão o sistema confere o certificado do servidor (a "identidade" dele): assim
 * ninguém consegue se passar pelo servidor de e-mail e ler as mensagens, inclusive as
 * de recuperação de senha. Só quando o cliente marca "Aceitar certificado não
 * confirmado" (servidor próprio com certificado interno ou vencido) a conferência é
 * desligada, e apenas para ele.
 */
import type { ConnectionOptions } from 'tls';

export interface SmtpCertificadoOpcao {
  ignorarCertificado?: boolean | null;
}

export function smtpTls(config: SmtpCertificadoOpcao | null | undefined): ConnectionOptions {
  return {
    rejectUnauthorized: !config?.ignorarCertificado,
    minVersion: 'TLSv1.2',
  };
}
