/*
 * AvisosJuridicoService — avisa por e-mail os envolvidos no processo quando um andamento
 * prazo ou audiência é gravado: advogados do processo, gestor do processo, executor do
 * prazo, advogado designado para a audiência, cliente principal do processo e um e-mail
 * a mais digitado na tela. Usa o SMTP do cliente (ou o da Qualidata).
 *
 * O aviso nunca impede a gravação: se o envio falhar, a tela recebe o motivo.
 */
import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EmailService } from 'src/modules/auth/email.service';
import { JwtPayload } from 'src/modules/auth/interfaces/jwt-payload.interface';
import { consultar } from './consultar';
import { ProcessoEntity } from './processos/processo.entity';

export interface QuemAvisar {
  advogados?: boolean;
  gestor?: boolean;
  /** Usuário executor do prazo. */
  executorId?: string | null;
  /** Advogado designado (audiência). */
  advogadoId?: number | null;
  /** Cliente principal do processo. */
  cliente?: boolean;
  /** Usuários escolhidos na tela (encaminhar publicação). */
  usuarios?: string[];
  /** E-mail a mais, digitado na tela. */
  email?: string | null;
}

export interface ResultadoAviso {
  /** Quem recebe o aviso. */
  enviadoPara: string[];
  /** O servidor de e-mail demorou: o envio continua em segundo plano. */
  emAndamento?: boolean;
  erro?: string;
}

/** Quanto a tela espera pelo envio antes de seguir (o envio continua depois). */
const ESPERA_MS = 8000;

const EMAIL = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/;

export function escaparHtml(v: string | null | undefined): string {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Corpo padrão do e-mail: título e uma tabela de "rótulo: valor". */
export function montarEmail(
  titulo: string,
  linhas: [string, string | null | undefined][],
): string {
  const tr = linhas
    .filter(([, v]) => v)
    .map(
      ([k, v]) =>
        `<tr><td style="padding:6px 12px;color:#6b7280;font-size:13px;vertical-align:top;white-space:nowrap">${escaparHtml(k)}</td>` +
        `<td style="padding:6px 12px;color:#111827;font-size:13px;white-space:pre-wrap">${escaparHtml(v)}</td></tr>`,
    )
    .join('');
  return `<div style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto">
  <div style="background:#0d1f3d;padding:20px;text-align:center"><h1 style="color:#fff;margin:0;font-size:20px">Global Office</h1></div>
  <div style="padding:24px;background:#f9fafb;border:1px solid #e5e7eb">
    <h2 style="color:#111827;margin-top:0;font-size:18px">${escaparHtml(titulo)}</h2>
    <table style="border-collapse:collapse;width:100%">${tr}</table>
  </div>
  <p style="color:#9ca3af;font-size:12px;text-align:center">Aviso automático do Global Office — Jurídico</p>
</div>`;
}

@Injectable()
export class AvisosJuridicoService {
  private readonly logger = new Logger(AvisosJuridicoService.name);

  constructor(
    @InjectRepository(ProcessoEntity)
    private readonly processos: Repository<ProcessoEntity>,
    private readonly email: EmailService,
  ) {}

  /** Tempo de espera pelo envio (os testes usam um valor menor). */
  esperaMs = ESPERA_MS;

  /** E-mails de quem deve ser avisado, sem repetir e só os válidos. */
  async destinatarios(
    processoId: number | null,
    quem: QuemAvisar,
  ): Promise<string[]> {
    const m = this.processos.manager;
    const lista: (string | null)[] = [];
    // Sem processo (publicação ainda não vinculada) não há advogados, gestor nem cliente.
    if (!processoId)
      quem = { ...quem, advogados: false, gestor: false, cliente: false };
    if (quem.advogados) {
      const r = await consultar<{ email: string | null }>(
        m,
        `SELECT COALESCE(NULLIF(a.email_notif, ''), NULLIF(a.pess_email, ''), NULLIF(a.comm_email, '')) AS email
           FROM jur_processo_advogados pa JOIN advogados a ON a.id = pa.advogado_id
          WHERE pa.processo_id = $1`,
        [processoId],
      );
      lista.push(...r.map((x) => x.email));
    }
    if (quem.gestor) {
      const r = await consultar<{ email: string | null }>(
        m,
        `SELECT u.email FROM jur_processos p JOIN users u ON u.id = p.gestor_id
          WHERE p.id = $1 AND u.deleted_at IS NULL`,
        [processoId],
      );
      lista.push(...r.map((x) => x.email));
    }
    if (quem.executorId) {
      const r = await consultar<{ email: string | null }>(
        m,
        `SELECT email FROM users WHERE id = $1 AND deleted_at IS NULL`,
        [quem.executorId],
      );
      lista.push(...r.map((x) => x.email));
    }
    if (quem.advogadoId) {
      const r = await consultar<{ email: string | null }>(
        m,
        `SELECT COALESCE(NULLIF(email_notif, ''), NULLIF(pess_email, ''), NULLIF(comm_email, '')) AS email
           FROM advogados WHERE id = $1`,
        [quem.advogadoId],
      );
      lista.push(...r.map((x) => x.email));
    }
    if (quem.cliente) {
      const r = await consultar<{ email: string | null }>(
        m,
        `SELECT pe.email FROM jur_processo_partes x JOIN pessoas pe ON pe.id = x.pessoa_id
          WHERE x.processo_id = $1 AND x.polo = 'cliente' AND x.principal`,
        [processoId],
      );
      lista.push(...r.map((x) => x.email));
    }
    if (quem.usuarios?.length) {
      const r = await consultar<{ email: string | null }>(
        m,
        `SELECT email FROM users WHERE id = ANY($1::uuid[]) AND deleted_at IS NULL`,
        [quem.usuarios],
      );
      lista.push(...r.map((x) => x.email));
    }
    lista.push(quem.email ?? null);
    const unicos = new Map<string, string>();
    for (const e of lista) {
      const limpo = (e ?? '').trim();
      if (EMAIL.test(limpo)) unicos.set(limpo.toLowerCase(), limpo);
    }
    return [...unicos.values()];
  }

  async avisar(
    processoId: number | null,
    quem: QuemAvisar,
    assunto: string,
    html: string,
    user: JwtPayload,
  ): Promise<ResultadoAviso> {
    const para = await this.destinatarios(processoId, quem);
    if (!para.length) return { enviadoPara: [] };
    // Um e-mail por pessoa: ninguém vê o endereço dos outros.
    const envio = Promise.all(
      para.map((to) =>
        this.email.send({
          to,
          subject: assunto,
          html,
          tenantId: user.tenantId,
        }),
      ),
    ).then(
      (): ResultadoAviso => ({ enviadoPara: para }),
      (err: unknown): ResultadoAviso => {
        const motivo = err instanceof Error ? err.message : 'erro desconhecido';
        this.logger.warn(
          `Aviso do Jurídico não enviado: ${motivo.slice(0, 200)}`,
        );
        return {
          enviadoPara: [],
          erro: 'Não foi possível enviar o aviso por e-mail. Confira a configuração de SMTP.',
        };
      },
    );
    let relogio: NodeJS.Timeout | undefined;
    const espera = new Promise<ResultadoAviso>((ok) => {
      relogio = setTimeout(
        () => ok({ enviadoPara: para, emAndamento: true }),
        this.esperaMs,
      );
    });
    try {
      return await Promise.race([envio, espera]);
    } finally {
      clearTimeout(relogio);
    }
  }
}
