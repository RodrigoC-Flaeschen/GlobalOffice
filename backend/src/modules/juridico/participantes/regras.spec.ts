import { normalizar, textoCombina, tipoPessoa } from './regras';

describe('tarefas vinculadas: o texto combina com a publicação ou o andamento', () => {
  const texto =
    'Fica a parte AUTORA intimada para apresentar Contrarrazões ao recurso de apelação.';

  it('ignora maiúsculas, acentos e espaços repetidos', () => {
    expect(normalizar('  Contrarrazões   AO  Recurso ')).toBe(
      'contrarrazoes ao recurso',
    );
    expect(textoCombina(texto, 'contrarrazoes', 'parcial')).toBe(true);
  });

  it('parcial: o trecho pode estar dentro de outra palavra', () => {
    expect(textoCombina(texto, 'intima', 'parcial')).toBe(true);
    expect(textoCombina(texto, 'apelação recurso', 'parcial')).toBe(false);
  });

  it('todas: todas as palavras, em qualquer ordem', () => {
    expect(textoCombina(texto, 'apelação recurso', 'todas')).toBe(true);
    expect(textoCombina(texto, 'apelação sentença', 'todas')).toBe(false);
  });

  it('exato: só palavra ou frase inteira', () => {
    expect(textoCombina(texto, 'parte autora intimada', 'exato')).toBe(true);
    expect(textoCombina(texto, 'intima', 'exato')).toBe(false);
    expect(textoCombina('Recurso.', 'recurso', 'exato')).toBe(true);
  });

  it('texto vazio nunca combina', () => {
    expect(textoCombina(texto, '   ', 'parcial')).toBe(false);
  });
});

describe('pré-participantes', () => {
  it('CNPJ vira pessoa jurídica; o resto, física', () => {
    expect(tipoPessoa('11.222.333/0001-81')).toBe('pj');
    expect(tipoPessoa('529.982.247-25')).toBe('pf');
    expect(tipoPessoa(null)).toBe('pf');
  });
});
