import {
  LIMITE_PUBLICACAO,
  MAX_PRAZOS,
  dataBr,
  lerPrazos,
  textoProcesso,
  textoPublicacao,
  type ProcessoParaIa,
} from './textos';

const publicacao = {
  dataPublicacao: '2026-03-05',
  diario: 'DJEN',
  orgao: 'TJDFT',
  vara: null,
  numeroProcesso: '0700001-11.2026.8.07.0001',
  cliente: 'Maria Exemplo',
  adverso: null,
  conteudo: 'Intime-se a parte ré para contestar.',
};

describe('textos da IA do Jurídico', () => {
  it('dataBr converte ISO e deixa vazio quando não há data', () => {
    expect(dataBr('2026-03-05')).toBe('05/03/2026');
    expect(dataBr(null)).toBe('');
  });

  it('textoPublicacao leva os dados preenchidos e o texto', () => {
    const t = textoPublicacao(publicacao);
    expect(t).toContain('- Data da publicação: 05/03/2026');
    expect(t).toContain('- Nosso cliente: Maria Exemplo');
    expect(t).not.toContain('Vara');
    expect(t).not.toContain('Parte contrária');
    expect(t).toContain('## Texto\nIntime-se a parte ré para contestar.');
  });

  it('textoPublicacao corta publicações enormes', () => {
    const t = textoPublicacao({
      ...publicacao,
      conteudo: 'x'.repeat(LIMITE_PUBLICACAO + 50),
    });
    expect(t).toContain('[texto cortado]');
    expect(t.length).toBeLessThan(LIMITE_PUBLICACAO + 500);
  });

  it('textoProcesso monta cadastro, andamentos, publicações e prazos', () => {
    const p: ProcessoParaIa = {
      pasta: 'P-001',
      numero: '0700001-11.2026.8.07.0001',
      tipo: 'judicial',
      acao: 'Cobrança',
      materia: null,
      situacao: 'Em andamento',
      foro: 'Brasília',
      uf: 'DF',
      objeto: null,
      cliente: 'Maria Exemplo',
      adverso: 'Empresa Exemplo',
      dataAjuizamento: '2026-01-10',
      dataTransitoJulgado: null,
      dataEncerramento: null,
      valorCausa: '1500.00',
      andamentos: [
        { data: '2026-03-01', andamento: 'Citação', despacho: 'Cite-se' },
      ],
      publicacoes: [],
      prazos: [
        {
          prazoFatal: '2026-03-26',
          compromisso: 'Réplica',
          detalhamento: null,
        },
      ],
    };
    const t = textoProcesso(p, '2026-03-10');
    expect(t).toContain('Data de hoje: 10/03/2026');
    expect(t).toContain('- Foro: Brasília / DF');
    expect(t).toContain('- Valor da causa: R$ 1500.00');
    expect(t).toContain('- 01/03/2026: Citação | Despacho: Cite-se');
    expect(t).toContain('Nenhuma publicação registrada.');
    expect(t).toContain('- 26/03/2026: Réplica');
    expect(t).not.toContain('Matéria');
  });

  it('lerPrazos aceita JSON cercado de texto e descarta itens inválidos', () => {
    const r = lerPrazos(
      'Segue:\n```json\n[{"descricao":"Contestação","dias":15,"contagem":"uteis","fundamento":"art. 335 do CPC"},' +
        '{"descricao":"","dias":5},{"descricao":"Pagamento","dias":"3","contagem":"corridos"},' +
        '{"descricao":"Absurdo","dias":900}]\n```',
    );
    expect(r).toEqual([
      {
        descricao: 'Contestação',
        dias: 15,
        contagem: 'uteis',
        fundamento: 'art. 335 do CPC',
      },
      {
        descricao: 'Pagamento',
        dias: 3,
        contagem: 'corridos',
        fundamento: null,
      },
    ]);
  });

  it('lerPrazos devolve [] sem prazos e null sem JSON legível', () => {
    expect(lerPrazos('[]')).toEqual([]);
    expect(lerPrazos('Não há prazos.')).toBeNull();
    expect(lerPrazos('[{"descricao": }]')).toBeNull();
  });

  it(`lerPrazos aproveita no máximo ${MAX_PRAZOS} prazos`, () => {
    const lista = Array.from({ length: 8 }, (_, i) => ({
      descricao: `Prazo ${i}`,
      dias: 5,
    }));
    expect(lerPrazos(JSON.stringify(lista))).toHaveLength(MAX_PRAZOS);
  });
});
