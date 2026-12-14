/*
 * Bloqueio temporário por excesso de senhas erradas no mesmo login.
 *
 * Além do limite de requisições por endereço (ThrottlerGuard), cada login (cliente +
 * usuário) aceita no máximo MAX_FALHAS senhas erradas em JANELA_MS. Depois disso fica
 * bloqueado por BLOQUEIO_MS, mesmo que as tentativas venham de endereços diferentes.
 * Fica em memória (uma instância da API); reiniciar a API zera os contadores.
 */
import { HttpException, HttpStatus } from '@nestjs/common';

export const MAX_FALHAS = 10;
export const JANELA_MS = 15 * 60 * 1000;
export const BLOQUEIO_MS = 15 * 60 * 1000;

interface Registro {
  falhas: number;
  inicio: number;
  bloqueadoAte: number;
}

export class LoginAttempts {
  private readonly mapa = new Map<string, Registro>();

  constructor(private readonly agora: () => number = Date.now) {}

  static chave(tenantId: string, login: string): string {
    return `${tenantId}:${(login ?? '').trim().toLowerCase()}`;
  }

  assertLiberado(chave: string): void {
    const r = this.mapa.get(chave);
    if (r && r.bloqueadoAte > this.agora()) {
      const min = Math.ceil((r.bloqueadoAte - this.agora()) / 60000);
      throw new HttpException(
        `Muitas tentativas com senha errada. Tente de novo em ${min} minuto(s) ou use "Esqueci a senha".`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  registrarFalha(chave: string): void {
    const t = this.agora();
    let r = this.mapa.get(chave);
    if (!r || t - r.inicio > JANELA_MS) r = { falhas: 0, inicio: t, bloqueadoAte: 0 };
    r.falhas += 1;
    if (r.falhas >= MAX_FALHAS) {
      r.bloqueadoAte = t + BLOQUEIO_MS;
      r.falhas = 0;
      r.inicio = t;
    }
    this.mapa.set(chave, r);
    if (this.mapa.size > 50_000) this.limpar();
  }

  registrarSucesso(chave: string): void {
    this.mapa.delete(chave);
  }

  private limpar() {
    const t = this.agora();
    for (const [k, r] of this.mapa) {
      if (r.bloqueadoAte < t && t - r.inicio > JANELA_MS) this.mapa.delete(k);
    }
  }
}
