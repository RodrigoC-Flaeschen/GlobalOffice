/*
 * Segredo que assina os tokens de login (JWT).
 *
 * - Se JWT_SECRET vier do ambiente, é usado (precisa ter 32+ caracteres).
 * - Se não vier e JWT_SECRET_FILE estiver definido, a API lê o segredo desse arquivo
 *   ou, no primeiro uso, gera um aleatório e grava lá (docker compose de homologação).
 * - Valores conhecidos (que já estiveram escritos no repositório) são recusados: quem
 *   conhece o segredo consegue criar um token de qualquer usuário, inclusive da Qualidata.
 */
import { randomBytes } from 'crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { dirname } from 'path';

export const KNOWN_PUBLIC_SECRETS = [
  'homologacao-troque-este-segredo-com-32-caracteres',
  'ci-segredo-com-pelo-menos-32-caracteres',
  'your-super-secret-jwt-key-change-in-production',
  'your-super-secret-key-minimum-32-characters-long',
  'change-me',
  'secret',
];

export function assertStrongJwtSecret(secret: string | undefined, allowKnown = false): string {
  const s = (secret ?? '').trim();
  if (s.length < 32) {
    throw new Error('JWT_SECRET precisa ter pelo menos 32 caracteres (ou defina JWT_SECRET_FILE).');
  }
  if (!allowKnown && KNOWN_PUBLIC_SECRETS.includes(s)) {
    throw new Error('JWT_SECRET usa um valor público conhecido. Defina um segredo próprio.');
  }
  return s;
}

/** Garante process.env.JWT_SECRET antes de a aplicação subir. */
export function ensureJwtSecret(env: NodeJS.ProcessEnv = process.env): void {
  const fromEnv = (env.JWT_SECRET ?? '').trim();
  // O CI usa um segredo de teste conhecido; fora de produção ele é aceito.
  const allowKnown = env.NODE_ENV !== 'production';
  if (fromEnv) {
    env.JWT_SECRET = assertStrongJwtSecret(fromEnv, allowKnown);
    return;
  }
  const file = (env.JWT_SECRET_FILE ?? '').trim();
  if (!file) {
    throw new Error('Defina JWT_SECRET (32+ caracteres) ou JWT_SECRET_FILE.');
  }
  if (!existsSync(file)) {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, randomBytes(48).toString('base64url'), { mode: 0o600, flag: 'wx' });
  }
  env.JWT_SECRET = assertStrongJwtSecret(readFileSync(file, 'utf8'), false);
}
