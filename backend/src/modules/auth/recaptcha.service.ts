/*
 * RecaptchaService — confere no Google se o "Não sou um robô" (reCAPTCHA v2)
 * marcado na tela de login é verdadeiro.
 *
 * Configuração (variáveis de ambiente):
 *   RECAPTCHA_SECRET_KEY  chave SECRETA do reCAPTCHA (painel do Google).
 *                         Vazia = conferência desligada (só para testes automatizados).
 *
 * Em homologação usamos a chave de TESTE pública do Google, que sempre aprova.
 */
import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

const VERIFY_URL = 'https://www.google.com/recaptcha/api/siteverify';
const TIMEOUT_MS = 8000;

export const RECAPTCHA_MSG_FALTANDO = 'Por favor, confirme que você não é um robô.';
export const RECAPTCHA_MSG_INVALIDO =
  'Não foi possível confirmar que você não é um robô. Marque a caixa novamente.';

@Injectable()
export class RecaptchaService {
  private readonly logger = new Logger(RecaptchaService.name);

  constructor(private readonly config: ConfigService) {}

  get enabled(): boolean {
    return !!this.secret;
  }

  private get secret(): string {
    return (this.config.get<string>('RECAPTCHA_SECRET_KEY') ?? '').trim();
  }

  /** Lança 401 se o captcha não foi marcado ou se o Google não confirmar. */
  async verify(token: string | undefined): Promise<void> {
    if (!this.enabled) return;
    if (!token || !token.trim()) {
      throw new UnauthorizedException(RECAPTCHA_MSG_FALTANDO);
    }

    const body = new URLSearchParams({ secret: this.secret, response: token });

    let ok = false;
    try {
      const res = await fetch(VERIFY_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      const data = (await res.json()) as { success?: boolean; 'error-codes'?: string[] };
      ok = data.success === true;
      if (!ok) this.logger.warn(`reCAPTCHA recusado: ${(data['error-codes'] ?? []).join(', ')}`);
    } catch (err) {
      // Sem resposta do Google: por segurança, não deixa entrar.
      this.logger.error(`Falha ao consultar o reCAPTCHA: ${(err as Error).message}`);
    }
    if (!ok) throw new UnauthorizedException(RECAPTCHA_MSG_INVALIDO);
  }
}
