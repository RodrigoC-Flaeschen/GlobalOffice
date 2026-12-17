import {
  clienteDaChave,
  conferirEstagiosMinimos,
  dominioDoSite,
  origemPermitida,
  proximoDoRodizio,
  emailValido,
  indicadores,
  montarMensagem,
  numeroWhatsapp,
  type LeadResumo,
} from './crm-regras';

const lead = (p: Partial<LeadResumo>): LeadResumo => ({
  criadoEm: '2026-11-10',
  fechamento: null,
  fechadoEm: null,
  proximoContato: null,
  ...p,
});

describe('CRM — indicadores do funil', () => {
  const hoje = '2026-12-17';

  it('conta em andamento, novos e fechados no mês, e a conversão', () => {
    const r = indicadores(
      [
        lead({ criadoEm: '2026-12-01' }),
        lead({
          criadoEm: '2026-12-05',
          fechamento: 'contratado',
          fechadoEm: '2026-12-10',
          convertido: true,
        }),
        lead({ fechamento: 'contratado', fechadoEm: '2026-12-12' }),
        lead({ fechamento: 'perdido', fechadoEm: '2026-12-15' }),
        lead({ fechamento: 'perdido', fechadoEm: '2026-11-20' }), // outro mês
        lead({}),
      ],
      hoje,
    );
    expect(r).toMatchObject({
      emAndamento: 2,
      novosNoMes: 2,
      contratadosNoMes: 2,
      convertidosNoMes: 1,
      perdidosNoMes: 1,
    });
    expect(r.conversao).toBe(66.7);
  });

  it('sem fechados no mês a conversão é zero', () => {
    expect(indicadores([lead({})], hoje).conversao).toBe(0);
  });

  it('contatos vencidos e para hoje contam só os leads abertos', () => {
    const r = indicadores(
      [
        lead({ proximoContato: '2026-12-16' }),
        lead({ proximoContato: '2026-12-17' }),
        lead({ proximoContato: '2026-12-18' }),
        lead({
          proximoContato: '2026-12-01',
          fechamento: 'perdido',
          fechadoEm: '2026-12-02',
        }),
      ],
      hoje,
    );
    expect(r.contatosVencidos).toBe(1);
    expect(r.contatosHoje).toBe(1);
  });
});

describe('CRM — mensagem padrão', () => {
  it('troca os campos e mantém o que não é campo', () => {
    expect(
      montarMensagem(
        'Olá {primeiro_nome}! Aqui é {responsavel}, do {escritorio}. {outro}',
        {
          nome: ' Maria da Silva ',
          responsavel: 'Dr. João',
          escritorio: 'Escritório Modelo',
        },
      ),
    ).toBe('Olá Maria! Aqui é Dr. João, do Escritório Modelo. {outro}');
  });

  it('campo sem valor fica vazio', () => {
    expect(montarMensagem('{nome} - {responsavel}', { nome: 'Ana' })).toBe(
      'Ana - ',
    );
  });
});

describe('CRM — contatos', () => {
  it('celular vira número de WhatsApp com 55', () => {
    expect(numeroWhatsapp('(51) 99999-8888')).toBe('5551999998888');
    expect(numeroWhatsapp('5551999998888')).toBe('5551999998888');
    expect(numeroWhatsapp('(51) 3333-4444')).toBe('555133334444');
    expect(numeroWhatsapp('123')).toBeNull();
    expect(numeroWhatsapp(null)).toBeNull();
  });

  it('confere o e-mail', () => {
    expect(emailValido('ana@exemplo.com.br')).toBe(true);
    expect(emailValido('ana@exemplo')).toBe(false);
    expect(emailValido('')).toBe(false);
  });
});

describe('CRM — estágios', () => {
  const e = (ativo: boolean, fechamento: 'contratado' | 'perdido' | null) => ({
    ativo,
    fechamento,
  });

  it('exige um estágio ativo de andamento, um de contratado e um de perdido', () => {
    expect(() =>
      conferirEstagiosMinimos([
        e(true, null),
        e(true, 'contratado'),
        e(true, 'perdido'),
      ]),
    ).not.toThrow();
    expect(() =>
      conferirEstagiosMinimos([
        e(false, null),
        e(true, 'contratado'),
        e(true, 'perdido'),
      ]),
    ).toThrow('um estágio de andamento');
    expect(() => conferirEstagiosMinimos([e(true, null)])).toThrow(
      'um de contratado, um de perdido',
    );
  });
});

describe('CRM — leads que chegam pelo site', () => {
  it('rodízio passa para o próximo ativo e volta ao começo', () => {
    const ativos = new Set(['a', 'b', 'd']);
    expect(proximoDoRodizio(['a', 'b', 'c', 'd'], ativos, null)).toBe('a');
    expect(proximoDoRodizio(['a', 'b', 'c', 'd'], ativos, 'a')).toBe('b');
    expect(proximoDoRodizio(['a', 'b', 'c', 'd'], ativos, 'b')).toBe('d'); // c inativo
    expect(proximoDoRodizio(['a', 'b', 'c', 'd'], ativos, 'd')).toBe('a');
    expect(proximoDoRodizio(['a', 'b'], ativos, 'x')).toBe('a'); // último saiu da lista
    expect(proximoDoRodizio(['c'], ativos, null)).toBeNull();
  });

  it('a chave do site diz o cliente; chave mal formada não vale', () => {
    const id = '0f8fad5b-d9cb-469f-a165-70867728950e';
    expect(clienteDaChave(`${id}.${'x'.repeat(40)}`)).toBe(id);
    expect(clienteDaChave(`${id}.curta`)).toBeNull();
    expect(clienteDaChave('qualquer-coisa')).toBeNull();
    expect(clienteDaChave(undefined)).toBeNull();
  });

  it('só aceita envio do site autorizado (ou de um subdomínio dele)', () => {
    expect(dominioDoSite('https://www.SuaEmpresa.com.br/contato')).toBe(
      'suaempresa.com.br',
    );
    expect(
      origemPermitida('https://suaempresa.com.br', 'www.suaempresa.com.br'),
    ).toBe(true);
    expect(
      origemPermitida('https://blog.suaempresa.com.br', 'suaempresa.com.br'),
    ).toBe(true);
    expect(
      origemPermitida(
        'https://suaempresa.com.br.golpe.com',
        'suaempresa.com.br',
      ),
    ).toBe(false);
    expect(origemPermitida('https://outra.com.br', 'suaempresa.com.br')).toBe(
      false,
    );
    expect(origemPermitida(undefined, 'suaempresa.com.br')).toBe(true);
    expect(origemPermitida('https://suaempresa.com.br', null)).toBe(false);
  });
});
