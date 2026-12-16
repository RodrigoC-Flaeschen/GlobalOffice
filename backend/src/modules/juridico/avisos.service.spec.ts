import { Repository } from 'typeorm';
import { EmailService } from 'src/modules/auth/email.service';
import { JwtPayload } from 'src/modules/auth/interfaces/jwt-payload.interface';
import {
  AvisosJuridicoService,
  escaparHtml,
  montarEmail,
} from './avisos.service';
import { ProcessoEntity } from './processos/processo.entity';

const user = { sub: 'u1', tenantId: 't1' } as JwtPayload;

function montar(respostas: Record<string, { email: string | null }[]>) {
  const query = jest.fn((sql: string) => {
    if (sql.includes('jur_processo_advogados'))
      return Promise.resolve(respostas.advogados ?? []);
    if (sql.includes('gestor_id'))
      return Promise.resolve(respostas.gestor ?? []);
    if (sql.includes('FROM advogados'))
      return Promise.resolve(respostas.designado ?? []);
    if (sql.includes('pessoas'))
      return Promise.resolve(respostas.cliente ?? []);
    if (sql.includes('ANY')) return Promise.resolve(respostas.usuarios ?? []);
    return Promise.resolve(respostas.executor ?? []);
  });
  const repo = { manager: { query } } as unknown as Repository<ProcessoEntity>;
  const send = jest.fn(() => Promise.resolve());
  const email = { send } as unknown as EmailService;
  return { service: new AvisosJuridicoService(repo, email), query, send };
}

describe('avisos por e-mail do Jurídico', () => {
  it('junta advogados, gestor, executor e e-mail digitado, sem repetir', async () => {
    const { service } = montar({
      advogados: [
        { email: 'ana@escritorio.com' },
        { email: null },
        { email: 'invalido' },
      ],
      gestor: [{ email: 'ANA@escritorio.com' }],
      executor: [{ email: 'joao@escritorio.com' }],
    });
    const para = await service.destinatarios(1, {
      advogados: true,
      gestor: true,
      executorId: 'x',
      email: ' cliente@empresa.com.br ',
    });
    expect(para).toEqual([
      'ANA@escritorio.com',
      'joao@escritorio.com',
      'cliente@empresa.com.br',
    ]);
  });

  it('audiência: avisa o advogado designado e o cliente do processo', async () => {
    const { service, query } = montar({
      designado: [{ email: 'designado@escritorio.com' }],
      cliente: [{ email: 'cliente@empresa.com.br' }],
    });
    const para = await service.destinatarios(1, {
      advogadoId: 7,
      cliente: true,
    });
    expect(para).toEqual([
      'designado@escritorio.com',
      'cliente@empresa.com.br',
    ]);
    expect(query).toHaveBeenCalledTimes(2);
  });

  it('sem processo: só usuários escolhidos e o e-mail digitado', async () => {
    const { service, query } = montar({
      advogados: [{ email: 'adv@x.com' }],
      usuarios: [{ email: 'bia@escritorio.com' }],
    });
    const para = await service.destinatarios(null, {
      advogados: true,
      gestor: true,
      cliente: true,
      usuarios: ['u1'],
      email: 'outro@x.com',
    });
    expect(para).toEqual(['bia@escritorio.com', 'outro@x.com']);
    expect(query).toHaveBeenCalledTimes(1);
  });

  it('só consulta quem foi marcado', async () => {
    const { service, query } = montar({});
    expect(await service.destinatarios(1, {})).toEqual([]);
    expect(query).not.toHaveBeenCalled();
  });

  it('manda um e-mail por pessoa, com o SMTP do cliente', async () => {
    const { service, send } = montar({
      advogados: [{ email: 'a@x.com' }, { email: 'b@x.com' }],
    });
    const r = await service.avisar(
      1,
      { advogados: true },
      'Assunto',
      '<p/>',
      user,
    );
    expect(r.enviadoPara).toEqual(['a@x.com', 'b@x.com']);
    expect(send).toHaveBeenCalledTimes(2);
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({ to: 'a@x.com', tenantId: 't1' }),
    );
  });

  it('falha no envio não derruba a gravação: devolve o motivo', async () => {
    const { service, send } = montar({ advogados: [{ email: 'a@x.com' }] });
    send.mockRejectedValueOnce(new Error('connect ECONNREFUSED'));
    const r = await service.avisar(1, { advogados: true }, 'A', '<p/>', user);
    expect(r.enviadoPara).toEqual([]);
    expect(r.erro).toContain('SMTP');
  });

  it('servidor de e-mail lento: a tela não espera, o envio segue em segundo plano', async () => {
    const { service, send } = montar({ advogados: [{ email: 'a@x.com' }] });
    service.esperaMs = 10;
    send.mockImplementationOnce(() => new Promise(() => undefined));
    const r = await service.avisar(1, { advogados: true }, 'A', '<p/>', user);
    expect(r).toEqual({ enviadoPara: ['a@x.com'], emAndamento: true });
  });

  it('o texto vai escapado no corpo do e-mail', () => {
    expect(escaparHtml('<b>"x"</b>')).toBe('&lt;b&gt;&quot;x&quot;&lt;/b&gt;');
    const html = montarEmail('Título <script>', [
      ['Andamento', '<img src=x onerror=alert(1)>'],
      ['Vazio', null],
    ]);
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<img');
    expect(html).not.toContain('Vazio');
  });
});
