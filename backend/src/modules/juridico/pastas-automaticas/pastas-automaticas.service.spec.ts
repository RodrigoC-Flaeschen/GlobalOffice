import { PastasAutomaticasService } from './pastas-automaticas.service';
import { PastaAutomaticaEntity } from './pasta-automatica.entity';

/** Repositório falso: guarda as chamadas e devolve o que cada teste pedir. */
function montar(
  opcoes: {
    padrao?: Partial<PastaAutomaticaEntity> | null;
    retornoUpdate?: unknown;
  } = {},
) {
  const update = jest.fn();
  const save = jest.fn((x: object) => Promise.resolve({ id: 1, ...x }));
  const repoTx = { update, save, create: (x: unknown) => x };
  const manager = {
    transaction: jest.fn((fn: (m: unknown) => unknown) =>
      Promise.resolve(fn({ getRepository: () => repoTx })),
    ),
    query: jest.fn(() => Promise.resolve(opcoes.retornoUpdate)),
  };
  const repo = {
    manager,
    findOne: jest.fn(
      ({ where }: { where: { padrao?: boolean; id?: number } }) =>
        Promise.resolve(
          where.padrao
            ? (opcoes.padrao ?? null)
            : { id: where.id, padrao: false },
        ),
    ),
  };
  return {
    service: new PastasAutomaticasService(repo as never),
    update,
    save,
  };
}

describe('PastasAutomaticasService', () => {
  it('prévia mostra a próxima pasta sem gastar o número', async () => {
    const { service } = montar({
      padrao: { prefixo: 'PJ-', contador: 3141, tamanho: 6 },
    });
    await expect(service.previa()).resolves.toEqual({ pasta: 'PJ-003142' });
  });

  it('sem regra padrão não há prévia', async () => {
    const { service } = montar({ padrao: null });
    await expect(service.previa()).resolves.toEqual({ pasta: null });
  });

  it('nova regra padrão tira a marcação das outras', async () => {
    const { service, update } = montar();
    await service.criar({ prefixo: 'X', padrao: true });
    expect(update).toHaveBeenCalledWith({ padrao: true }, { padrao: false });
  });

  it('regra que não é padrão não mexe nas outras', async () => {
    const { service, update } = montar();
    await service.criar({ prefixo: 'X' });
    expect(update).not.toHaveBeenCalled();
  });

  it('não aceita id nem cliente vindos da tela', async () => {
    const { service, save } = montar();
    await service.criar({ prefixo: 'X', id: 99, tenantId: 'outro' } as never);
    expect(save.mock.calls[0][0]).not.toHaveProperty('id');
    expect(save.mock.calls[0][0]).not.toHaveProperty('tenantId');
  });

  it('reserva a próxima pasta com o número já somado no banco', async () => {
    const { service } = montar({
      retornoUpdate: [[{ prefixo: 'PJ-', contador: 3142, tamanho: 6 }], 1],
    });
    await expect(service.reservarProxima()).resolves.toBe('PJ-003142');
  });

  it('sem regra padrão não reserva número', async () => {
    const { service } = montar({ retornoUpdate: [[], 0] });
    await expect(service.reservarProxima()).resolves.toBeNull();
  });
});
