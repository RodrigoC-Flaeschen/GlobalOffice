import { BadRequestException } from '@nestjs/common';
import { comLinkConferido, linkReuniao, pedidoReuniao } from './zoom-regras';

describe('reunião virtual', () => {
  it('aceita só link https e vazio vira null', () => {
    expect(linkReuniao(' https://us02web.zoom.us/j/123 ')).toBe(
      'https://us02web.zoom.us/j/123',
    );
    expect(linkReuniao('')).toBeNull();
    expect(linkReuniao(null)).toBeNull();
    expect(() => linkReuniao('javascript:alert(1)')).toThrow(
      BadRequestException,
    );
    expect(() => linkReuniao('http://zoom.us/j/1')).toThrow(
      BadRequestException,
    );
    expect(() => linkReuniao('zoom.us/j/1')).toThrow(BadRequestException);
  });

  it('só confere o link quando ele vem no corpo', () => {
    expect(comLinkConferido({ assunto: 'x' })).toEqual({ assunto: 'x' });
    expect(comLinkConferido({ linkReuniao: '' })).toEqual({
      linkReuniao: null,
    });
  });

  it('monta o pedido ao ZOOM no horário de Brasília com a duração do compromisso', () => {
    expect(
      pedidoReuniao({
        topico: 'Reunião com cliente',
        data: '2026-12-20',
        horaInicio: '09:30:00',
        horaFim: '10:15',
      }),
    ).toMatchObject({
      topic: 'Reunião com cliente',
      type: 2,
      start_time: '2026-12-20T09:30:00',
      timezone: 'America/Sao_Paulo',
      duration: 45,
    });
    expect(
      pedidoReuniao({ topico: ' ', data: '2026-12-20', horaInicio: '09:30' }),
    ).toMatchObject({ topic: 'Reunião', duration: 60 });
  });
});
