import {
  REGRAS_TROCA_EXECUTOR,
  sqlTroca,
  valoresTroca,
} from './trocar-executor';
import { filtroAcessos } from './controle-acesso';

describe('Trocar executor', () => {
  const de = { id: 'id-de', nome: 'Ana' };
  const para = { id: 'id-para', nome: 'Bruno' };

  it('cada regra só mexe no que está em aberto', () => {
    for (const regra of REGRAS_TROCA_EXECUTOR) {
      const sql = sqlTroca(regra);
      expect(sql).toContain(
        `UPDATE ${regra.tabela} SET ${regra.coluna} = $1 WHERE ${regra.coluna} = $2 AND `,
      );
      expect(regra.pendente.trim()).not.toBe('');
    }
  });

  it('tarefas concluídas não mudam de executor', () => {
    const regra = REGRAS_TROCA_EXECUTOR.find(
      (r) => r.tabela === 'tarefas' && r.coluna === 'executor',
    )!;
    expect(sqlTroca(regra)).toContain(`situacao <> 'concluida'`);
  });

  it('prazos cumpridos e excluídos não mudam de executor', () => {
    const regra = REGRAS_TROCA_EXECUTOR.find((r) => r.tabela === 'jur_prazos')!;
    expect(sqlTroca(regra)).toContain(
      'cumprido_em IS NULL AND deleted_at IS NULL',
    );
  });

  it('usa o nome no Administrativo e o id no Jurídico', () => {
    const tarefa = REGRAS_TROCA_EXECUTOR.find((r) => r.tabela === 'tarefas')!;
    const prazo = REGRAS_TROCA_EXECUTOR.find((r) => r.tabela === 'jur_prazos')!;
    expect(valoresTroca(tarefa, de, para)).toEqual(['Bruno', 'Ana']);
    expect(valoresTroca(prazo, de, para)).toEqual(['id-para', 'id-de']);
  });
});

describe('Controle de acesso', () => {
  it('sem filtro lista todos os acessos', () => {
    const { from, params } = filtroAcessos({});
    expect(from).not.toContain('WHERE');
    expect(params).toEqual([]);
  });

  it('a data final inclui o dia inteiro e os parâmetros seguem a ordem', () => {
    const { from, params } = filtroAcessos({
      de: '2026-12-01',
      ate: '2026-12-17',
      userId: 'u1',
    });
    expect(from).toContain('a.data_hora >= $1::date');
    expect(from).toContain('a.data_hora < $2::date + 1');
    expect(from).toContain('a.user_id = $3');
    expect(params).toEqual(['2026-12-01', '2026-12-17', 'u1']);
  });

  it('"somente vinculados" mostra só usuários ligados a um cliente', () => {
    const { from, params } = filtroAcessos({ somenteVinculados: true });
    expect(from).toContain('WHERE u.pessoa_id IS NOT NULL');
    expect(params).toEqual([]);
  });
});
