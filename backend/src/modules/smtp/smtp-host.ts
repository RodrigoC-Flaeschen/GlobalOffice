/*
 * Proteção do "Testar SMTP": impede usar o servidor da API para sondar a rede interna
 * (o próprio servidor, o endereço de metadados da nuvem etc.) e portas que não são de
 * e-mail.
 */
import { BadRequestException } from '@nestjs/common';
import { lookup } from 'dns/promises';
import { isIP } from 'net';

export const PORTAS_SMTP = [25, 465, 587, 2525];

export function enderecoBloqueado(ip: string): boolean {
  const v = ip.toLowerCase().replace(/^::ffff:/, '');
  if (isIP(v) === 4) {
    const [a, b] = v.split('.').map(Number);
    return a === 127 || a === 0 || (a === 169 && b === 254) || a >= 224;
  }
  return v === '::1' || v === '::' || v.startsWith('fe80:') || v.startsWith('ff');
}

export async function assertHostSmtpPermitido(host: string, porta: number): Promise<void> {
  if (!PORTAS_SMTP.includes(porta)) {
    throw new BadRequestException(`Porta não permitida para SMTP. Use ${PORTAS_SMTP.join(', ')}.`);
  }
  let enderecos: string[];
  try {
    enderecos = isIP(host) ? [host] : (await lookup(host, { all: true })).map((r) => r.address);
  } catch {
    throw new BadRequestException('Servidor SMTP não encontrado. Confira o endereço.');
  }
  if (enderecos.length === 0 || enderecos.some(enderecoBloqueado)) {
    throw new BadRequestException('Endereço de servidor SMTP não permitido.');
  }
}
