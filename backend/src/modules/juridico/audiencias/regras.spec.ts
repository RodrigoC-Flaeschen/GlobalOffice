import { conferirDatas, limparTestemunhas } from './regras';

describe('regras da audiência', () => {
  const hoje = '2026-12-16';

  it('aceita AR antes ou no dia da audiência', () => {
    expect(
      conferirDatas({ data: '2027-01-10', dataAr: '2026-12-01' }, hoje),
    ).toBeNull();
    expect(
      conferirDatas({ data: '2027-01-10', dataAr: '2027-01-10' }, hoje),
    ).toBeNull();
    expect(conferirDatas({ data: '2027-01-10' }, hoje)).toBeNull();
  });

  it('recusa AR depois da audiência', () => {
    expect(
      conferirDatas({ data: '2027-01-10', dataAr: '2027-01-11' }, hoje),
    ).toContain('AR');
  });

  it('só confirma quem realizou a partir do dia da audiência', () => {
    expect(
      conferirDatas({ data: '2026-12-17', realizadaPorId: 'u' }, hoje),
    ).toContain('realizou');
    expect(conferirDatas({ data: hoje, realizadaPorId: 'u' }, hoje)).toBeNull();
    expect(
      conferirDatas({ data: '2026-12-01', realizadaPorId: 'u' }, hoje),
    ).toBeNull();
  });

  it('testemunhas: tira linhas em branco e nomes repetidos', () => {
    expect(
      limparTestemunhas([
        { nome: ' Maria ', email: 'm@x.com' },
        { nome: '  ' },
        { nome: 'MARIA' },
        { nome: 'José', telefone: '11999990000' },
      ]),
    ).toEqual([
      { nome: 'Maria', email: 'm@x.com' },
      { nome: 'José', telefone: '11999990000' },
    ]);
  });
});
