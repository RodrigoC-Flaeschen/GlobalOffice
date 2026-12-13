/*
 * Senhas e chaves de integração (SMTP, IA, WhatsApp) guardadas criptografadas no banco.
 *
 * - AES-256-GCM. O valor gravado começa com "enc:v1:"; valores antigos, em texto puro,
 *   continuam sendo lidos e passam a ser criptografados na próxima vez que forem salvos.
 * - A chave vem de DATA_SECRET_KEY, ou do arquivo DATA_SECRET_FILE (gerado no 1º uso,
 *   como o segredo do login). Sem nenhum dos dois (desenvolvimento e testes), a chave é
 *   derivada do JWT_SECRET.
 * - Para a tela, o valor nunca volta inteiro: só "••••••••" + os 4 últimos caracteres.
 */
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { dirname } from 'path';
import { Logger } from '@nestjs/common';
import type { ValueTransformer } from 'typeorm';

const PREFIX = 'enc:v1:';
export const MASCARA = '••••••••';
let cachedKey: Buffer | null = null;

/** Garante a chave antes de a aplicação subir (gera o arquivo no primeiro uso). */
export function ensureDataSecretKey(env: NodeJS.ProcessEnv = process.env): void {
  if ((env.DATA_SECRET_KEY ?? '').trim()) return;
  const file = (env.DATA_SECRET_FILE ?? '').trim();
  if (!file) return;
  if (!existsSync(file)) {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, randomBytes(32).toString('base64url'), { mode: 0o600, flag: 'wx' });
  }
  env.DATA_SECRET_KEY = readFileSync(file, 'utf8').trim();
}

function key(): Buffer {
  if (cachedKey) return cachedKey;
  const base = (process.env.DATA_SECRET_KEY ?? '').trim() || `jwt:${process.env.JWT_SECRET ?? ''}`;
  cachedKey = createHash('sha256').update(`globaloffice-dados:${base}`).digest();
  return cachedKey;
}

/** Só para testes. */
export function resetSecretKeyCache() {
  cachedKey = null;
}

export function encryptSecret(plain: string | null | undefined): string {
  if (!plain) return '';
  if (plain.startsWith(PREFIX)) return plain;
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key(), iv);
  const data = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return PREFIX + Buffer.concat([iv, tag, data]).toString('base64');
}

export function decryptSecret(stored: string | null | undefined): string {
  if (!stored) return '';
  if (!stored.startsWith(PREFIX)) return stored; // valor antigo, ainda em texto puro
  try {
    const raw = Buffer.from(stored.slice(PREFIX.length), 'base64');
    const decipher = createDecipheriv('aes-256-gcm', key(), raw.subarray(0, 12));
    decipher.setAuthTag(raw.subarray(12, 28));
    return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString('utf8');
  } catch {
    new Logger('SecretBox').warn('Não foi possível ler uma senha guardada (a chave mudou?). Salve-a de novo.');
    return '';
  }
}

/** Para usar em @Column({ transformer: secretColumn }). */
export const secretColumn: ValueTransformer = {
  to: (v: string | null | undefined) => (v === undefined ? v : encryptSecret(v)),
  from: (v: string | null | undefined) => decryptSecret(v),
};

/** Valor para mostrar na tela: nunca o segredo inteiro. */
export function maskSecret(v: string | null | undefined): string {
  if (!v) return '';
  return MASCARA + (v.length > 8 ? v.slice(-4) : '');
}

/** O valor veio da tela sem ser alterado (ainda mascarado)? */
export function isMaskedSecret(v: string | null | undefined): boolean {
  return typeof v === 'string' && v.startsWith(MASCARA);
}

/**
 * Valor a gravar quando a tela envia o formulário: mascarado ou ausente mantém o atual;
 * vazio apaga; qualquer outro valor substitui.
 */
export function nextSecretValue(sent: string | null | undefined, current: string | null | undefined): string {
  if (sent === undefined || sent === null || isMaskedSecret(sent)) return current ?? '';
  return sent;
}
