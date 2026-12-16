import { limparChaves, mudarStatus, numeroCnj } from './regras';

const vazia = {
  analisadaEm: null,
  analisadaPor: null,
  conferidaEm: null,
  conferidaPor: null,
  baixadaEm: null,
  baixadaPor: null,
};
const ontem = new Date('2026-12-15T10:00:00Z');
const agora = new Date('2026-12-16T10:00:00Z');

describe('etapas da publicação', () => {
  it('analisar marca só a primeira etapa', () => {
    const r = mudarStatus(vazia, 'analisada', 'ana', agora);
    expect(r).toMatchObject({
      status: 'analisada',
      analisadaEm: agora,
      analisadaPor: 'ana',
      conferidaEm: null,
      baixadaEm: null,
    });
  });

  it('baixar direto preenche as etapas anteriores em branco', () => {
    const r = mudarStatus(vazia, 'baixada', 'ana', agora);
    expect([r.analisadaPor, r.conferidaPor, r.baixadaPor]).toEqual([
      'ana',
      'ana',
      'ana',
    ]);
  });

  it('mantém quem fez a etapa antes', () => {
    const r = mudarStatus(
      { ...vazia, analisadaEm: ontem, analisadaPor: 'joao' },
      'conferida',
      'ana',
      agora,
    );
    expect(r.analisadaEm).toBe(ontem);
    expect(r.analisadaPor).toBe('joao');
    expect(r.conferidaPor).toBe('ana');
  });

  it('voltar apaga as etapas posteriores', () => {
    const baixada = mudarStatus(vazia, 'baixada', 'ana', ontem);
    const r = mudarStatus(baixada, 'analisada', 'joao', agora);
    expect(r.status).toBe('analisada');
    expect(r.analisadaPor).toBe('ana');
    expect(r.conferidaEm).toBeNull();
    expect(r.baixadaPor).toBeNull();
    expect(mudarStatus(baixada, 'recente', 'joao', agora)).toEqual({
      status: 'recente',
      ...vazia,
    });
  });
});

describe('número do processo da publicação', () => {
  it('aceita o número CNJ com ou sem máscara', () => {
    expect(numeroCnj('0001234-56.2026.8.26.0100')).toBe('00012345620268260100');
    expect(numeroCnj('00012345620268260100')).toBe('00012345620268260100');
  });
  it('ignora números que não são CNJ', () => {
    expect(numeroCnj('123/2020')).toBeNull();
    expect(numeroCnj(null)).toBeNull();
  });
});

it('chaves sem repetir e sem linhas em branco', () => {
  expect(limparChaves([' Ana Souza ', 'ana souza', '', 'A. Souza'])).toEqual([
    'Ana Souza',
    'A. Souza',
  ]);
});
