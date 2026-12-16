import { condicoesDeTexto, palavras } from './busca';

describe('busca de jurisprudências por palavras', () => {
  const montar = (b: Parameters<typeof condicoesDeTexto>[1]) => {
    const params: string[] = [];
    const sql = condicoesDeTexto('j.ementa', b, (v) => {
      params.push(v);
      return `$${params.length}`;
    });
    return { sql, params };
  };

  it('separa as palavras, sem repetir nem passar de 20', () => {
    expect(palavras('  dano   moral dano ')).toEqual(['dano', 'moral']);
    expect(palavras(undefined)).toEqual([]);
    const muitas = Array.from({ length: 30 }, (_, i) => `p${i}`).join(' ');
    expect(palavras(muitas)).toHaveLength(20);
  });

  it('todas as palavras: uma condição para cada', () => {
    const { sql, params } = montar({ todas: 'dano moral' });
    expect(sql).toEqual([
      "unaccent(COALESCE(j.ementa, '')) ILIKE unaccent($1)",
      "unaccent(COALESCE(j.ementa, '')) ILIKE unaccent($2)",
    ]);
    expect(params).toEqual(['%dano%', '%moral%']);
  });

  it('qualquer palavra fica num OR; sem as palavras vira NOT', () => {
    const { sql, params } = montar({
      qualquer: 'INSS aposentadoria',
      sem: 'rural',
    });
    expect(sql).toHaveLength(2);
    expect(sql[0]).toMatch(/^\(.* OR .*\)$/);
    expect(sql[1]).toMatch(/^NOT /);
    expect(params).toEqual(['%INSS%', '%aposentadoria%', '%rural%']);
  });

  it('escapa os curingas do LIKE digitados pela pessoa', () => {
    expect(montar({ todas: '100%_ok' }).params).toEqual(['%100\\%\\_ok%']);
  });

  it('sem palavras, nenhuma condição', () => {
    expect(montar({}).sql).toEqual([]);
  });
});
