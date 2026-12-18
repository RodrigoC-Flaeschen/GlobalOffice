/*
 * Regras da reunião virtual: o link precisa ser um endereço https (nunca outro tipo de
 * link, que poderia rodar código na tela), e o pedido ao ZOOM usa o horário de Brasília.
 */
import { BadRequestException } from '@nestjs/common';

export const FUSO = 'America/Sao_Paulo';
const DURACAO_PADRAO = 60;

/** Link vazio vira null; link que não é https é recusado. */
export function linkReuniao(valor: unknown): string | null {
  if (valor === undefined || valor === null || valor === '') return null;
  if (typeof valor !== 'string')
    throw new BadRequestException('Link da reunião inválido.');
  const texto = valor.trim();
  if (!texto) return null;
  let url: URL;
  try {
    url = new URL(texto);
  } catch {
    throw new BadRequestException(
      'Link da reunião inválido. Use o endereço completo, começando com https://',
    );
  }
  if (url.protocol !== 'https:' || texto.length > 500) {
    throw new BadRequestException(
      'Link da reunião inválido. Use o endereço completo, começando com https://',
    );
  }
  return texto;
}

/** Aplica a regra do link quando o corpo da agenda traz o campo. */
export function comLinkConferido<T extends Record<string, unknown>>(
  body: T,
): T {
  if (!('linkReuniao' in body)) return body;
  return { ...body, linkReuniao: linkReuniao(body.linkReuniao) };
}

const minutos = (hora: string) => {
  const [h, m] = hora.split(':').map(Number);
  return h * 60 + (m || 0);
};

export interface DadosReuniao {
  topico: string;
  data: string; // AAAA-MM-DD
  horaInicio: string; // HH:MM
  horaFim?: string | null;
}

/** Corpo do pedido "criar reunião" da API do ZOOM (reunião agendada, tipo 2). */
export function pedidoReuniao(d: DadosReuniao) {
  const inicio = d.horaInicio.slice(0, 5);
  const fim = d.horaFim?.slice(0, 5);
  const duracao =
    fim && minutos(fim) > minutos(inicio)
      ? minutos(fim) - minutos(inicio)
      : DURACAO_PADRAO;
  return {
    topic: d.topico.trim().slice(0, 200) || 'Reunião',
    type: 2,
    start_time: `${d.data}T${inicio}:00`,
    timezone: FUSO,
    duration: duracao,
    settings: { join_before_host: false, waiting_room: true },
  };
}
