import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, ILike, In, IsNull, Not, Repository } from 'typeorm';
import { UnidadeCobrancaEntity } from './entities/unidade-cobranca.entity';
import { UnidadeCobrancaContatoEntity } from './entities/unidade-cobranca-contato.entity';
import { RegistroCobrancaEntity } from './entities/registro-cobranca.entity';
import { CobrancaTarefaEntity } from './entities/cobranca-tarefa.entity';
import { CobrancaEntity } from './entities/cobranca.entity';
import { CobrancaHistoricoContatoEntity } from './entities/cobranca-historico-contato.entity';
import { CobrancaNegociacaoEntity } from './entities/cobranca-negociacao.entity';
import { CobrancaTextoNotificacaoEntity } from './entities/cobranca-texto-notificacao.entity';
import { IndiceCorrecaoEntity } from '../indices-correcao/entities/indice-correcao.entity';
import { PessoaEntity } from '../pessoas/entities/pessoa.entity';
import { PessoaGrupoEntity } from '../pessoas/entities/pessoa-grupo.entity';
import { TabelaItemEntity } from '../tabelas/entities/tabela-item.entity';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { UnidadeImportada } from './importacao-unidades.util';
import { TenantContext, tenantIdOf, stripProtectedFields } from 'src/common/tenant';

interface LinhaImportacao {
  unidade: string | null;
  proprietario: string | null;
  vencimento: string | null;
  valor: number | null;
}

@Injectable()
export class GestaoCobrancaService {
  constructor(
    @InjectRepository(UnidadeCobrancaEntity)
    private readonly repo: Repository<UnidadeCobrancaEntity>,
    @InjectRepository(UnidadeCobrancaContatoEntity)
    private readonly contatoRepo: Repository<UnidadeCobrancaContatoEntity>,
    @InjectRepository(RegistroCobrancaEntity)
    private readonly registroRepo: Repository<RegistroCobrancaEntity>,
    @InjectRepository(CobrancaTarefaEntity)
    private readonly tarefaRepo: Repository<CobrancaTarefaEntity>,
    @InjectRepository(PessoaEntity)
    private readonly pessoaRepo: Repository<PessoaEntity>,
    @InjectRepository(PessoaGrupoEntity)
    private readonly pessoaGrupoRepo: Repository<PessoaGrupoEntity>,
    @InjectRepository(TabelaItemEntity)
    private readonly tabelaItemRepo: Repository<TabelaItemEntity>,
    @InjectRepository(CobrancaEntity)
    private readonly cobrancaRepo: Repository<CobrancaEntity>,
    @InjectRepository(CobrancaHistoricoContatoEntity)
    private readonly historicoContatoRepo: Repository<CobrancaHistoricoContatoEntity>,
    @InjectRepository(CobrancaNegociacaoEntity)
    private readonly negociacaoRepo: Repository<CobrancaNegociacaoEntity>,
    @InjectRepository(IndiceCorrecaoEntity)
    private readonly indiceRepo: Repository<IndiceCorrecaoEntity>,
    @InjectRepository(CobrancaTextoNotificacaoEntity)
    private readonly textoNotificacaoRepo: Repository<CobrancaTextoNotificacaoEntity>,
  ) {}

  async findAllTextosNotificacao(user: JwtPayload) {
    return this.textoNotificacaoRepo.find({
      where: { tenantId: tenantIdOf(user), deletedAt: IsNull() } as FindOptionsWhere<CobrancaTextoNotificacaoEntity>,
      order: { id: 'DESC' },
    });
  }

  async createTextoNotificacao(body: Record<string, unknown>, user: JwtPayload) {
    const titulo = (body.titulo as string)?.trim();
    if (!titulo) throw new BadRequestException('Título da configuração é obrigatório');
    const entity = this.textoNotificacaoRepo.create({
      tenantId: tenantIdOf(user),
      titulo,
      ordemDisparo: body.ordemDisparo != null && body.ordemDisparo !== '' ? Number(body.ordemDisparo) : null,
      numeroRepeticoes: body.numeroRepeticoes != null && body.numeroRepeticoes !== '' ? Number(body.numeroRepeticoes) : null,
      emailRemetenteNome: (body.emailRemetenteNome as string) || null,
      emailRemetenteConta: (body.emailRemetenteConta as string) || null,
      emailAssunto: (body.emailAssunto as string) || null,
      emailMensagem: (body.emailMensagem as string) || null,
      whatsappMensagem: (body.whatsappMensagem as string) || null,
    });
    return this.textoNotificacaoRepo.save(entity);
  }

  async updateTextoNotificacao(id: number, body: Record<string, unknown>, user: JwtPayload) {
    const entity = await this.textoNotificacaoRepo.findOne({
      where: { id, tenantId: tenantIdOf(user), deletedAt: IsNull() } as FindOptionsWhere<CobrancaTextoNotificacaoEntity>,
    });
    if (!entity) throw new NotFoundException('Configuração não encontrada');
    if (body.titulo !== undefined) {
      const titulo = (body.titulo as string)?.trim();
      if (!titulo) throw new BadRequestException('Título da configuração é obrigatório');
      entity.titulo = titulo;
    }
    if (body.ordemDisparo !== undefined) entity.ordemDisparo = body.ordemDisparo != null && body.ordemDisparo !== '' ? Number(body.ordemDisparo) : null;
    if (body.numeroRepeticoes !== undefined) entity.numeroRepeticoes = body.numeroRepeticoes != null && body.numeroRepeticoes !== '' ? Number(body.numeroRepeticoes) : null;
    if (body.emailRemetenteNome !== undefined) entity.emailRemetenteNome = (body.emailRemetenteNome as string) || null;
    if (body.emailRemetenteConta !== undefined) entity.emailRemetenteConta = (body.emailRemetenteConta as string) || null;
    if (body.emailAssunto !== undefined) entity.emailAssunto = (body.emailAssunto as string) || null;
    if (body.emailMensagem !== undefined) entity.emailMensagem = (body.emailMensagem as string) || null;
    if (body.whatsappMensagem !== undefined) entity.whatsappMensagem = (body.whatsappMensagem as string) || null;
    return this.textoNotificacaoRepo.save(entity);
  }

  async removeTextoNotificacao(id: number, user: JwtPayload) {
    const entity = await this.textoNotificacaoRepo.findOne({
      where: { id, tenantId: tenantIdOf(user), deletedAt: IsNull() } as FindOptionsWhere<CobrancaTextoNotificacaoEntity>,
    });
    if (!entity) throw new NotFoundException('Configuração não encontrada');
    await this.textoNotificacaoRepo.softDelete(id);
    return { success: true };
  }

  async findAllUnidades(user: JwtPayload, clienteId?: number) {
    const unidades = await this.repo.find({
      where: {
        tenantId: tenantIdOf(user),
        deletedAt: IsNull(),
        ...(clienteId ? { clienteId } : {}),
      } as FindOptionsWhere<UnidadeCobrancaEntity>,
    });
    return unidades.sort((a, b) =>
      a.identificacaoUnidade.localeCompare(b.identificacaoUnidade, 'pt-BR', {
        numeric: true,
        sensitivity: 'base',
      }),
    );
  }

  // Para cada nome informado, verifica se já existe uma unidade cadastrada
  // (para o mesmo cliente) com um contato ou com o nome principal batendo
  // com esse nome — usado na importação de inadimplência, quando a
  // planilha traz o nome do proprietário mas não o código da unidade.
  async buscarUnidadesPorNome(
    user: JwtPayload,
    clienteId: number,
    nomes: string[],
  ): Promise<Record<string, string | null>> {
    const resultado: Record<string, string | null> = {};
    for (const nome of nomes) resultado[nome] = null;

    const nomesNormalizados = new Set(
      nomes.map((n) => n.trim().toLowerCase()).filter(Boolean),
    );
    if (nomesNormalizados.size === 0) return resultado;

    const unidades = await this.repo.find({
      where: {
        tenantId: tenantIdOf(user),
        clienteId,
        deletedAt: IsNull(),
      } as FindOptionsWhere<UnidadeCobrancaEntity>,
    });
    const mapaPorNome = new Map<string, string>();
    for (const u of unidades) {
      if (u.nomeContato) {
        mapaPorNome.set(
          u.nomeContato.trim().toLowerCase(),
          u.identificacaoUnidade,
        );
      }
    }

    const unidadeIds = unidades.map((u) => u.id);
    if (unidadeIds.length > 0) {
      const contatos = await this.contatoRepo.find({
        where: {
          unidadeId: In(unidadeIds),
          deletedAt: IsNull(),
        } as FindOptionsWhere<UnidadeCobrancaContatoEntity>,
      });
      const identificacaoPorUnidadeId = new Map(
        unidades.map((u) => [u.id, u.identificacaoUnidade]),
      );
      for (const c of contatos) {
        const chave = c.nomeContato.trim().toLowerCase();
        if (!mapaPorNome.has(chave)) {
          const codigo = identificacaoPorUnidadeId.get(c.unidadeId);
          if (codigo) mapaPorNome.set(chave, codigo);
        }
      }
    }

    for (const nome of nomes) {
      resultado[nome] = mapaPorNome.get(nome.trim().toLowerCase()) ?? null;
    }
    return resultado;
  }

  // ─── Clientes do grupo Cobrança ─────────────────────────────────────────
  // "Fazer parte do grupo Cobrança" é definido em Cadastros > Pessoas/Cliente,
  // no botão "Grupo de Clientes" — o mesmo vínculo pessoa↔grupo usado ali
  // (tabela pessoa_grupos, apontando para o item "Cobrança" cadastrado em
  // Tabelas > Grupos de Clientes) é o que usamos aqui.

  async findClientesCobranca(user: JwtPayload) {
    const grupo = await this.tabelaItemRepo.findOne({
      where: {
        tenantId: tenantIdOf(user),
        tipo: 'grupos-clientes',
        descricao: ILike('%cobran%'),
        deletedAt: IsNull(),
      } as FindOptionsWhere<TabelaItemEntity>,
    });
    if (!grupo) return [];

    const vinculos = await this.pessoaGrupoRepo.find({
      where: {
        grupoId: grupo.id,
        tenantId: tenantIdOf(user),
      } as FindOptionsWhere<PessoaGrupoEntity>,
    });
    const ids = vinculos.map((v) => v.pessoaId);
    if (ids.length === 0) return [];

    const pessoas = await this.pessoaRepo.find({
      where: {
        id: In(ids),
        deletedAt: IsNull(),
      } as FindOptionsWhere<PessoaEntity>,
      order: { nome: 'ASC' },
    });

    const unidades = await this.repo.find({
      where: {
        clienteId: In(ids),
        tenantId: tenantIdOf(user),
        deletedAt: IsNull(),
      } as FindOptionsWhere<UnidadeCobrancaEntity>,
    });
    const totalUnidadesPorCliente = new Map<number, number>();
    for (const u of unidades) {
      if (u.clienteId == null) continue;
      totalUnidadesPorCliente.set(
        u.clienteId,
        (totalUnidadesPorCliente.get(u.clienteId) ?? 0) + 1,
      );
    }

    return pessoas.map((p) => ({
      id: p.id,
      nome: p.nome,
      cpfCnpj: p.cpfCnpj,
      cidade: p.cidade,
      uf: p.uf,
      telefone: p.telefone,
      celular: p.celular,
      email: p.email,
      totalUnidades: totalUnidadesPorCliente.get(p.id) ?? 0,
    }));
  }

  async findOneUnidade(id: number, user: JwtPayload) {
    const entity = await this.repo.findOne({
      where: {
        id,
        tenantId: tenantIdOf(user),
        deletedAt: IsNull(),
      } as FindOptionsWhere<UnidadeCobrancaEntity>,
    });
    if (!entity) throw new NotFoundException('Unidade não encontrada');
    return entity;
  }

  async createUnidade(body: Record<string, unknown>, user: JwtPayload) {
    const entity = this.repo.create({
      ...(stripProtectedFields(body) as Partial<UnidadeCobrancaEntity>),
      tenantId: tenantIdOf(user),
    });
    const saved = await this.repo.save(entity);

    // O contato informado junto com o cadastro da unidade também vira o
    // primeiro registro na lista de contatos da unidade.
    const nomeContato = (body.nomeContato as string | undefined)?.trim();
    if (nomeContato) {
      const contato = this.contatoRepo.create({
        tenantId: tenantIdOf(user),
        unidadeId: saved.id,
        nomeContato,
        cpf: (body.cpf as string) || null,
        tipoContato: (body.tipoContato as string) || null,
        cep: (body.cep as string) || null,
        endereco: (body.endereco as string) || null,
        numero: (body.numero as string) || null,
        complemento: (body.complemento as string) || null,
        bairro: (body.bairro as string) || null,
        cidade: (body.cidade as string) || null,
        uf: (body.uf as string) || null,
        email: (body.email as string) || null,
        telefone: (body.telefone as string) || null,
        celular: (body.celular as string) || null,
        observacoes: (body.observacoes as string) || null,
      });
      await this.contatoRepo.save(contato);
    }

    return saved;
  }

  async updateUnidade(
    id: number,
    body: Record<string, unknown>,
    user: JwtPayload,
  ) {
    const entity = await this.findOneUnidade(id, user);
    Object.assign(entity, stripProtectedFields(body));
    return this.repo.save(entity);
  }

  async removeUnidade(id: number, user: JwtPayload): Promise<void> {
    await this.findOneUnidade(id, user);
    await this.repo.softDelete(id);
  }

  // ─── Contatos da Unidade ────────────────────────────────────────────────

  async findContatos(unidadeId: number, user: JwtPayload) {
    await this.findOneUnidade(unidadeId, user);
    return this.contatoRepo.find({
      where: {
        unidadeId,
        tenantId: tenantIdOf(user),
        deletedAt: IsNull(),
      } as FindOptionsWhere<UnidadeCobrancaContatoEntity>,
      order: { id: 'ASC' },
    });
  }

  async createContato(
    unidadeId: number,
    body: Record<string, unknown>,
    user: JwtPayload,
  ) {
    await this.findOneUnidade(unidadeId, user);
    const entity = this.contatoRepo.create({
      ...(stripProtectedFields(body) as Partial<UnidadeCobrancaContatoEntity>),
      unidadeId,
      tenantId: tenantIdOf(user),
    });
    return this.contatoRepo.save(entity);
  }

  private async findOneContato(
    unidadeId: number,
    contatoId: number,
    user: JwtPayload,
  ) {
    const entity = await this.contatoRepo.findOne({
      where: {
        id: contatoId,
        unidadeId,
        tenantId: tenantIdOf(user),
        deletedAt: IsNull(),
      } as FindOptionsWhere<UnidadeCobrancaContatoEntity>,
    });
    if (!entity) throw new NotFoundException('Contato não encontrado');
    return entity;
  }

  async updateContato(
    unidadeId: number,
    contatoId: number,
    body: Record<string, unknown>,
    user: JwtPayload,
  ) {
    const entity = await this.findOneContato(unidadeId, contatoId, user);
    Object.assign(entity, stripProtectedFields(body));
    return this.contatoRepo.save(entity);
  }

  async removeContato(
    unidadeId: number,
    contatoId: number,
    user: JwtPayload,
  ): Promise<void> {
    await this.findOneContato(unidadeId, contatoId, user);
    await this.contatoRepo.softDelete(contatoId);
  }

  // ─── Registros de Cobrança ──────────────────────────────────────────────

  async findAllRegistros(
    user: JwtPayload,
    filtros: {
      unidade?: string;
      status?: string;
      de?: string;
      ate?: string;
      clienteId?: number;
    },
  ) {
    const where = {
      tenantId: tenantIdOf(user),
      deletedAt: IsNull(),
      ...(filtros.status ? { status: filtros.status } : {}),
      ...(filtros.clienteId ? { clienteId: filtros.clienteId } : {}),
    } as FindOptionsWhere<RegistroCobrancaEntity>;

    const registros = await this.registroRepo.find({
      where,
      order: { vencimento: 'DESC', id: 'DESC' },
    });

    const unidadeIds = [...new Set(registros.map((r) => r.unidadeCobrancaId))];
    const unidades = unidadeIds.length
      ? await this.repo.find({
          where: {
            id: In(unidadeIds),
          } as FindOptionsWhere<UnidadeCobrancaEntity>,
        })
      : [];
    const unidadeMap = new Map(unidades.map((u) => [u.id, u]));

    let resultado = registros.map((r) => {
      const unidade = unidadeMap.get(r.unidadeCobrancaId);
      return {
        ...r,
        unidade: unidade?.identificacaoUnidade ?? null,
        clienteNome: unidade?.clienteNome ?? null,
      };
    });

    if (filtros.unidade) {
      const q = filtros.unidade.toLowerCase();
      resultado = resultado.filter((r) =>
        (r.unidade ?? '').toLowerCase().includes(q),
      );
    }
    const de = filtros.de;
    if (de) resultado = resultado.filter((r) => r.vencimento >= de);
    const ate = filtros.ate;
    if (ate) resultado = resultado.filter((r) => r.vencimento <= ate);

    return resultado;
  }

  async findRegistroDaCobranca(cobrancaId: number, user: JwtPayload) {
    return this.registroRepo.findOne({
      where: {
        cobrancaId,
        tenantId: tenantIdOf(user),
        deletedAt: IsNull(),
      } as FindOptionsWhere<RegistroCobrancaEntity>,
      order: { vencimento: 'ASC', id: 'ASC' },
    });
  }

  async createRegistroCobranca(
    body: Record<string, unknown>,
    user: JwtPayload,
  ) {
    if (!body.unidadeCobrancaId)
      throw new BadRequestException('Informe a unidade.');
    if (!body.vencimento)
      throw new BadRequestException('Informe o vencimento.');
    if (body.valor == null) throw new BadRequestException('Informe o valor.');

    const unidadeCobrancaId = Number(body.unidadeCobrancaId);
    const vencimento = body.vencimento as string;
    const hoje = new Date().toISOString().slice(0, 10);

    const unidade = await this.repo.findOne({
      where: {
        id: unidadeCobrancaId,
        tenantId: tenantIdOf(user),
        deletedAt: IsNull(),
      } as FindOptionsWhere<UnidadeCobrancaEntity>,
    });
    if (!unidade) throw new NotFoundException('Unidade não encontrada');

    let cobranca: CobrancaEntity | null = null;
    if (body.cobrancaId != null) {
      // Item incluído a partir da tela de Detalhe de uma cobrança específica
      // (ex.: aba "Itens da cobrança") — entra sempre nesse caso, mesmo que
      // ele já esteja encerrado.
      cobranca = await this.findOneCobranca(Number(body.cobrancaId), user);
    } else {
      // Fluxo de "Nova Cobrança": se a unidade já tem uma cobrança em aberto,
      // o novo débito entra junto dela (mesma linha na grid) — só cria um
      // caso novo se a unidade ainda não tiver nenhum em aberto.
      cobranca = await this.cobrancaRepo.findOne({
        where: {
          unidadeCobrancaId,
          situacao: 'aberta',
          deletedAt: IsNull(),
        } as FindOptionsWhere<CobrancaEntity>,
        order: { id: 'ASC' },
      });
      if (!cobranca) {
        cobranca = await this.cobrancaRepo.save(
          this.cobrancaRepo.create({
            tenantId: tenantIdOf(user),
            clienteId: unidade.clienteId as number,
            unidadeCobrancaId,
            dataAbertura: hoje,
            situacao: 'aberta',
            negociacao: 'sem_acordo',
          }),
        );
      }
    }

    return this.registroRepo.save(
      this.registroRepo.create({
        tenantId: tenantIdOf(user),
        unidadeCobrancaId,
        cobrancaId: cobranca.id,
        clienteId: unidade.clienteId,
        valor: body.valor as number,
        vencimento,
        competencia: (body.competencia as string) || null,
        observacoes: (body.observacoes as string) || null,
        status: vencimento < hoje ? 'vencido' : 'em dia',
      }),
    );
  }

  async updateRegistroCobranca(
    id: number,
    body: Record<string, unknown>,
    user: JwtPayload,
  ) {
    const registro = await this.registroRepo.findOne({
      where: {
        id,
        tenantId: tenantIdOf(user),
        deletedAt: IsNull(),
      } as FindOptionsWhere<RegistroCobrancaEntity>,
    });
    if (!registro) throw new NotFoundException('Registro não encontrado');

    if (body.vencimento) registro.vencimento = body.vencimento as string;
    if (body.valor != null) registro.valor = body.valor as number;
    if ('competencia' in body)
      registro.competencia = (body.competencia as string) || null;
    if ('observacoes' in body)
      registro.observacoes = (body.observacoes as string) || null;
    if ('dataPagamento' in body)
      registro.dataPagamento = (body.dataPagamento as string) || null;
    if ('valorPago' in body)
      registro.valorPago =
        body.valorPago != null ? (body.valorPago as number) : null;
    if ('formaPagamento' in body)
      registro.formaPagamento = (body.formaPagamento as string) || null;

    const hoje = new Date().toISOString().slice(0, 10);
    registro.status = registro.dataPagamento
      ? 'pago'
      : registro.vencimento < hoje
        ? 'vencido'
        : 'em dia';

    return this.registroRepo.save(registro);
  }

  async removeRegistroCobranca(id: number, user: JwtPayload): Promise<void> {
    const registro = await this.registroRepo.findOne({
      where: {
        id,
        tenantId: tenantIdOf(user),
        deletedAt: IsNull(),
      } as FindOptionsWhere<RegistroCobrancaEntity>,
    });
    if (!registro) throw new NotFoundException('Registro não encontrado');
    await this.registroRepo.softDelete(id);
  }

  // ─── Itens da cobrança (débitos vinculados a um caso, com encargos) ─────

  // Índice padrão de correção monetária dos débitos de cobrança quando o
  // cliente não tem um índice específico definido no cadastro dele. Os
  // dados vêm da tabela indices_correcao (mesma que o login master mantém
  // atualizada com o BCB, em Índice de Correção).
  private static readonly INDICE_CORRECAO_PADRAO = 'INPC';

  private async resolverIndiceCorrecao(
    clienteId: number,
    user: JwtPayload,
  ): Promise<string> {
    const pessoa = await this.pessoaRepo.findOne({
      where: {
        id: clienteId,
        tenantId: tenantIdOf(user),
        deletedAt: IsNull(),
      } as FindOptionsWhere<PessoaEntity>,
    });
    return (
      pessoa?.indiceCorrecao || GestaoCobrancaService.INDICE_CORRECAO_PADRAO
    );
  }

  private async carregarFatoresCorrecao(
    indice: string,
  ): Promise<{ mes: string; fatorAcumulado: number }[]> {
    // Índices de correção são globais e ficam no banco central.
    const linhas = await TenantContext.runCentral(() =>
      this.indiceRepo.find({
        where: {
          indice: indice.toUpperCase(),
        } as FindOptionsWhere<IndiceCorrecaoEntity>,
        order: { mes: 'ASC' },
      }),
    );
    return linhas.map((l) => ({
      mes: l.mes,
      fatorAcumulado: Number(l.fatorAcumulado),
    }));
  }

  // Fator acumulado do índice até o mês da data informada. Se o mês exato
  // ainda não tiver sido publicado (ex.: mês corrente), usa o último mês
  // disponível antes dele — mesma lógica usada no mercado para correção
  // monetária de dívidas.
  private fatorCorrecaoNaData(
    fatores: { mes: string; fatorAcumulado: number }[],
    data: Date,
  ): number {
    const mesAlvo = `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}-01`;
    let fator = 1;
    for (const f of fatores) {
      if (f.mes > mesAlvo) break;
      fator = f.fatorAcumulado;
    }
    return fator;
  }

  private calcularEncargosItem(
    valor: number,
    vencimento: string,
    cobranca: CobrancaEntity,
    hoje: Date,
    fatoresCorrecao: { mes: string; fatorAcumulado: number }[],
  ) {
    const arredonda = (n: number) => Math.round(n * 100) / 100;
    const dias = Math.max(
      0,
      Math.floor(
        (hoje.getTime() - new Date(vencimento + 'T00:00:00').getTime()) /
          86400000,
      ),
    );
    const meses = Math.floor(dias / 30);

    // Correção monetária pelo INPC: aplica a variação acumulada do índice
    // entre o mês do vencimento e o mês de hoje sobre o valor original.
    const fatorVencimento = this.fatorCorrecaoNaData(
      fatoresCorrecao,
      new Date(vencimento + 'T00:00:00'),
    );
    const fatorHoje = this.fatorCorrecaoNaData(fatoresCorrecao, hoje);
    const principal =
      fatorVencimento > 0
        ? arredonda(valor * (fatorHoje / fatorVencimento))
        : valor;

    const percentualJurosMensal = Number(cobranca.percentualJuros);
    const percentualJurosProrata = arredonda(
      percentualJurosMensal * (dias / 30),
    );
    const juros = arredonda(principal * (percentualJurosProrata / 100));

    const percentualMulta = Number(cobranca.percentualMulta);
    const multa = dias > 0 ? arredonda(principal * (percentualMulta / 100)) : 0;

    // Acréscimos por item ainda não têm lançamento próprio — fica em 0 até
    // existir uma tela para incluir um acréscimo específico de um débito.
    const acrescimos = 0;
    const dividaTotal = arredonda(principal + juros + multa + acrescimos);

    const percentualHonorarios = Number(cobranca.percentualHonorarios);
    const honorarios = arredonda(dividaTotal * (percentualHonorarios / 100));
    const valorTotal = arredonda(dividaTotal + honorarios);

    return {
      dias,
      meses,
      principalAtualizado: principal,
      percentualJurosMensal,
      percentualJurosProrata,
      juros,
      percentualMulta,
      multa,
      acrescimos,
      dividaTotal,
      percentualHonorarios,
      honorarios,
      valorTotal,
    };
  }

  async findItensDaCobranca(cobrancaId: number, user: JwtPayload) {
    const cobranca = await this.findOneCobranca(cobrancaId, user);
    const debitos = await this.registroRepo.find({
      where: {
        cobrancaId,
        tenantId: tenantIdOf(user),
        deletedAt: IsNull(),
        tipoRegistro: 'debito',
      } as FindOptionsWhere<RegistroCobrancaEntity>,
      order: { vencimento: 'ASC', id: 'ASC' },
    });

    const negociacaoIds = [
      ...new Set(
        debitos
          .map((d) => d.negociacaoId)
          .filter((id): id is number => id != null),
      ),
    ];
    const parcelas = negociacaoIds.length
      ? await this.registroRepo.find({
          where: {
            negociacaoId: In(negociacaoIds),
            tipoRegistro: 'parcela',
            deletedAt: IsNull(),
          } as FindOptionsWhere<RegistroCobrancaEntity>,
        })
      : [];
    const parcelaIdsPorNegociacao = new Map<number, number[]>();
    for (const p of parcelas) {
      if (p.negociacaoId == null) continue;
      const lista = parcelaIdsPorNegociacao.get(p.negociacaoId) ?? [];
      lista.push(p.id);
      parcelaIdsPorNegociacao.set(p.negociacaoId, lista);
    }
    // Débitos com acordo firmado "congelam" na data em que o acordo foi
    // feito — não devem continuar acumulando juros/multa/honorários.
    const negociacoes = negociacaoIds.length
      ? await this.negociacaoRepo.find({
          where: { id: In(negociacaoIds) } as FindOptionsWhere<CobrancaNegociacaoEntity>,
        })
      : [];
    const dataNegociacaoPorId = new Map(
      negociacoes.map((n) => [n.id, new Date(n.dataNegociacao + 'T00:00:00')]),
    );

    const hoje = new Date();
    const indiceCorrecao = await this.resolverIndiceCorrecao(
      cobranca.clienteId,
      user,
    );
    const fatoresCorrecao = await this.carregarFatoresCorrecao(indiceCorrecao);
    return debitos.map((d) => {
      const dataReferencia =
        d.negociacaoId != null
          ? (dataNegociacaoPorId.get(d.negociacaoId) ?? hoje)
          : hoje;
      return {
        ...d,
        ...this.calcularEncargosItem(
          Number(d.valor),
          d.vencimento,
          cobranca,
          dataReferencia,
          fatoresCorrecao,
        ),
        negociacaoParcelaIds:
          d.negociacaoId != null
            ? (parcelaIdsPorNegociacao.get(d.negociacaoId) ?? [])
            : [],
      };
    });
  }

  async removeRegistrosCobranca(
    ids: number[],
    user: JwtPayload,
  ): Promise<void> {
    if (!ids?.length) return;
    const registros = await this.registroRepo.find({
      where: {
        id: In(ids),
        tenantId: tenantIdOf(user),
        deletedAt: IsNull(),
      } as FindOptionsWhere<RegistroCobrancaEntity>,
    });
    if (!registros.length) return;
    await this.registroRepo.softDelete(registros.map((r) => r.id));
  }

  // ─── Negociação de parcelamento ──────────────────────────────────────────

  async findParcelasDaCobranca(cobrancaId: number, user: JwtPayload) {
    await this.findOneCobranca(cobrancaId, user);
    return this.registroRepo.find({
      where: {
        cobrancaId,
        tenantId: tenantIdOf(user),
        deletedAt: IsNull(),
        tipoRegistro: 'parcela',
      } as FindOptionsWhere<RegistroCobrancaEntity>,
      order: { numeroParcela: 'ASC', id: 'ASC' },
    });
  }

  async createNegociacao(
    body: {
      cobrancaId?: number;
      registroIds?: number[];
      valorExtra?: number;
      valorExtraDescricao?: string | null;
      entrada?: { valor?: number; vencimento?: string } | null;
      blocos?: Array<{
        valor?: number;
        vencimento?: string;
        quantidade?: number;
      }>;
    },
    user: JwtPayload,
  ) {
    if (!body.cobrancaId) throw new BadRequestException('Informe a cobrança.');
    if (!body.registroIds?.length)
      throw new BadRequestException(
        'Selecione ao menos um débito para negociar.',
      );

    const entrada =
      body.entrada && Number(body.entrada.valor) > 0 && body.entrada.vencimento
        ? {
            valor: Number(body.entrada.valor),
            vencimento: body.entrada.vencimento,
          }
        : null;
    const blocos = (body.blocos ?? [])
      .filter(
        (b) => Number(b.valor) > 0 && Number(b.quantidade) > 0 && b.vencimento,
      )
      .map((b) => ({
        valor: Number(b.valor),
        vencimento: b.vencimento as string,
        quantidade: Number(b.quantidade),
      }));
    if (!entrada && blocos.length === 0) {
      throw new BadRequestException(
        'Defina a entrada ou ao menos um parcelamento para o acordo.',
      );
    }

    const cobranca = await this.findOneCobranca(body.cobrancaId, user);
    const debitos = await this.registroRepo.find({
      where: {
        id: In(body.registroIds),
        cobrancaId: cobranca.id,
        tenantId: tenantIdOf(user),
        tipoRegistro: 'debito',
        deletedAt: IsNull(),
      } as FindOptionsWhere<RegistroCobrancaEntity>,
    });
    if (debitos.length !== body.registroIds.length) {
      throw new BadRequestException(
        'Algum débito selecionado não foi encontrado.',
      );
    }
    if (debitos.some((d) => d.negociacaoId != null)) {
      throw new BadRequestException(
        'Algum débito selecionado já está em uma negociação. Desfaça antes de negociar de novo.',
      );
    }

    const hoje = new Date();
    const indiceCorrecao = await this.resolverIndiceCorrecao(
      cobranca.clienteId,
      user,
    );
    const fatoresCorrecao = await this.carregarFatoresCorrecao(indiceCorrecao);
    const valorDebitos = debitos.reduce(
      (soma, d) =>
        soma +
        this.calcularEncargosItem(
          Number(d.valor),
          d.vencimento,
          cobranca,
          hoje,
          fatoresCorrecao,
        ).valorTotal,
      0,
    );
    const valorExtra = Math.round((body.valorExtra ?? 0) * 100) / 100;
    const valorTotal = valorDebitos + valorExtra;
    const quantidadeParcelas =
      (entrada ? 1 : 0) + blocos.reduce((soma, b) => soma + b.quantidade, 0);

    const negociacao = await this.negociacaoRepo.save(
      this.negociacaoRepo.create({
        tenantId: tenantIdOf(user),
        cobrancaId: cobranca.id,
        dataNegociacao: hoje.toISOString().slice(0, 10),
        quantidadeParcelas,
        valorTotal: Math.round(valorTotal * 100) / 100,
        valorExtra,
        valorExtraDescricao: body.valorExtraDescricao || null,
      }),
    );

    await this.registroRepo.update(
      {
        id: In(debitos.map((d) => d.id)),
      } as FindOptionsWhere<RegistroCobrancaEntity>,
      {
        negociacaoId: negociacao.id,
      },
    );

    // "Definição das parcelas": a entrada (se houver) é a parcela 1, e cada
    // parcelamento vira um bloco de parcelas com o mesmo valor, vencendo a
    // cada 30 dias a partir do vencimento informado naquele bloco.
    let numero = 1;
    const parcelasParaCriar: {
      valor: number;
      vencimento: string;
      numeroParcela: number;
    }[] = [];
    if (entrada) {
      parcelasParaCriar.push({
        valor: Math.round(entrada.valor * 100) / 100,
        vencimento: entrada.vencimento,
        numeroParcela: numero++,
      });
    }
    for (const bloco of blocos) {
      const inicio = new Date(bloco.vencimento + 'T00:00:00');
      for (let i = 0; i < bloco.quantidade; i++) {
        const vencimento = new Date(inicio);
        vencimento.setDate(vencimento.getDate() + 30 * i);
        parcelasParaCriar.push({
          valor: Math.round(bloco.valor * 100) / 100,
          vencimento: vencimento.toISOString().slice(0, 10),
          numeroParcela: numero++,
        });
      }
    }

    const parcelas = parcelasParaCriar.map((p) =>
      this.registroRepo.create({
        tenantId: tenantIdOf(user),
        unidadeCobrancaId: cobranca.unidadeCobrancaId,
        cobrancaId: cobranca.id,
        clienteId: cobranca.clienteId,
        valor: p.valor,
        vencimento: p.vencimento,
        status: 'em dia',
        negociacaoId: negociacao.id,
        tipoRegistro: 'parcela',
        numeroParcela: p.numeroParcela,
        observacoes: `Parcela ${p.numeroParcela}/${parcelasParaCriar.length} da negociação #${negociacao.id}`,
      }),
    );
    await this.registroRepo.save(parcelas);

    if (cobranca.negociacao !== 'com_acordo') {
      cobranca.negociacao = 'com_acordo';
      await this.cobrancaRepo.save(cobranca);
    }

    return negociacao;
  }

  async desfazerNegociacao(id: number, user: JwtPayload): Promise<void> {
    const negociacao = await this.negociacaoRepo.findOne({
      where: {
        id,
        tenantId: tenantIdOf(user),
        deletedAt: IsNull(),
      } as FindOptionsWhere<CobrancaNegociacaoEntity>,
    });
    if (!negociacao) throw new NotFoundException('Negociação não encontrada');

    await this.registroRepo.update(
      {
        negociacaoId: negociacao.id,
        tipoRegistro: 'debito',
      } as FindOptionsWhere<RegistroCobrancaEntity>,
      { negociacaoId: null },
    );
    const parcelas = await this.registroRepo.find({
      where: {
        negociacaoId: negociacao.id,
        tipoRegistro: 'parcela',
        deletedAt: IsNull(),
      } as FindOptionsWhere<RegistroCobrancaEntity>,
    });
    if (parcelas.length)
      await this.registroRepo.softDelete(parcelas.map((p) => p.id));

    await this.negociacaoRepo.softDelete(negociacao.id);

    const restantes = await this.registroRepo.count({
      where: {
        cobrancaId: negociacao.cobrancaId,
        tipoRegistro: 'debito',
        negociacaoId: Not(IsNull()),
        deletedAt: IsNull(),
      } as FindOptionsWhere<RegistroCobrancaEntity>,
    });
    if (restantes === 0) {
      const cobranca = await this.cobrancaRepo.findOne({
        where: { id: negociacao.cobrancaId } as FindOptionsWhere<CobrancaEntity>,
      });
      if (cobranca && cobranca.negociacao !== 'sem_acordo') {
        cobranca.negociacao = 'sem_acordo';
        await this.cobrancaRepo.save(cobranca);
      }
    }
  }

  // ─── Importação de planilha de inadimplência ────────────────────────────

  async importarInadimplencia(
    body: {
      clienteId?: number;
      clienteNome?: string;
      linhas?: LinhaImportacao[];
    },
    user: JwtPayload,
  ) {
    const clienteId = body.clienteId;
    if (!clienteId)
      throw new BadRequestException('Selecione um cliente antes de importar.');

    const clienteNome = body.clienteNome ?? null;
    const linhasValidas = (body.linhas ?? []).filter(
      (
        l,
      ): l is {
        unidade: string;
        proprietario: string | null;
        vencimento: string;
        valor: number;
      } => !!l.unidade && !!l.vencimento && l.valor != null,
    );

    if (linhasValidas.length === 0) {
      return { unidadesCriadas: 0, registrosCriados: 0 };
    }

    const codigosUnicos = [
      ...new Set(linhasValidas.map((l) => l.unidade.trim())),
    ];

    const existentes = await this.repo.find({
      where: {
        tenantId: tenantIdOf(user),
        clienteId,
        deletedAt: IsNull(),
      } as FindOptionsWhere<UnidadeCobrancaEntity>,
    });
    const mapaUnidades = new Map<string, UnidadeCobrancaEntity>();
    for (const u of existentes) {
      mapaUnidades.set(u.identificacaoUnidade.trim().toLowerCase(), u);
    }

    const faltantes = codigosUnicos.filter(
      (c) => !mapaUnidades.has(c.toLowerCase()),
    );
    if (faltantes.length > 0) {
      const novas = faltantes.map((codigo) => {
        const linhaRef = linhasValidas.find(
          (l) => l.unidade.trim().toLowerCase() === codigo.toLowerCase(),
        );
        return this.repo.create({
          tenantId: tenantIdOf(user),
          clienteId,
          clienteNome,
          identificacaoUnidade: codigo,
          nomeContato: linhaRef?.proprietario ?? null,
        });
      });
      const criadas = await this.repo.save(novas);
      for (const u of criadas)
        mapaUnidades.set(u.identificacaoUnidade.trim().toLowerCase(), u);

      // O proprietário informado na planilha também vira o primeiro
      // registro na lista de Contatos da unidade, igual ao cadastro manual.
      const novosContatos = criadas
        .filter((u) => u.nomeContato?.trim())
        .map((u) =>
          this.contatoRepo.create({
            tenantId: tenantIdOf(user),
            unidadeId: u.id,
            nomeContato: u.nomeContato!.trim(),
            tipoContato: 'Proprietário',
          }),
        );
      if (novosContatos.length > 0) await this.contatoRepo.save(novosContatos);
    }

    // Evita duplicar lançamentos: se a planilha trouxer um débito que já foi
    // importado antes (mesma unidade + vencimento + valor), pulamos ele.
    const unidadeIdsEnvolvidas = [
      ...new Set([...mapaUnidades.values()].map((u) => u.id)),
    ];
    const registrosExistentes = unidadeIdsEnvolvidas.length
      ? await this.registroRepo.find({
          where: {
            unidadeCobrancaId: In(unidadeIdsEnvolvidas),
            deletedAt: IsNull(),
          } as FindOptionsWhere<RegistroCobrancaEntity>,
        })
      : [];
    const chaveDuplicidade = (
      unidadeCobrancaId: number,
      vencimento: string,
      valor: number,
    ) => `${unidadeCobrancaId}|${vencimento}|${Number(valor).toFixed(2)}`;
    const jaImportados = new Set(
      registrosExistentes.map((r) =>
        chaveDuplicidade(r.unidadeCobrancaId, r.vencimento, r.valor),
      ),
    );

    const hoje = new Date().toISOString().slice(0, 10);
    const linhasNovas = linhasValidas.filter((l) => {
      const unidade = mapaUnidades.get(l.unidade.trim().toLowerCase())!;
      return !jaImportados.has(
        chaveDuplicidade(unidade.id, l.vencimento, l.valor),
      );
    });
    const registrosIgnorados = linhasValidas.length - linhasNovas.length;
    const unidadesComDebitoNovo = new Set(
      linhasNovas.map(
        (l) => mapaUnidades.get(l.unidade.trim().toLowerCase())!.id,
      ),
    );

    // Cada unidade que vai receber débito precisa de uma cobrança para
    // agrupá-lo — reaproveita a que já está em aberto, ou cria uma nova.
    // Isso é resolvido ANTES de criar os débitos para já gravá-los com o
    // vínculo (cobranca_id) certo, em vez de deixá-los soltos.
    const cobrancasExistentes = unidadeIdsEnvolvidas.length
      ? await this.cobrancaRepo.find({
          where: {
            unidadeCobrancaId: In(unidadeIdsEnvolvidas),
            situacao: 'aberta',
            deletedAt: IsNull(),
          } as FindOptionsWhere<CobrancaEntity>,
        })
      : [];
    const cobrancaIdPorUnidade = new Map<number, number>(
      cobrancasExistentes.map((c) => [c.unidadeCobrancaId, c.id]),
    );
    const unidadesSemCobranca = [...unidadesComDebitoNovo].filter(
      (id) => !cobrancaIdPorUnidade.has(id),
    );
    if (unidadesSemCobranca.length > 0) {
      const novasCobrancas = await this.cobrancaRepo.save(
        unidadesSemCobranca.map((unidadeCobrancaId) =>
          this.cobrancaRepo.create({
            tenantId: tenantIdOf(user),
            clienteId,
            unidadeCobrancaId,
            dataAbertura: hoje,
            situacao: 'aberta',
            negociacao: 'sem_acordo',
          }),
        ),
      );
      for (const c of novasCobrancas)
        cobrancaIdPorUnidade.set(c.unidadeCobrancaId, c.id);
    }

    const registros = linhasNovas.map((l) => {
      const unidade = mapaUnidades.get(l.unidade.trim().toLowerCase())!;
      return this.registroRepo.create({
        tenantId: tenantIdOf(user),
        unidadeCobrancaId: unidade.id,
        cobrancaId: cobrancaIdPorUnidade.get(unidade.id) ?? null,
        clienteId,
        valor: l.valor,
        vencimento: l.vencimento,
        status: l.vencimento < hoje ? 'vencido' : 'em dia',
        observacoes: l.proprietario
          ? `Importado da planilha — Proprietário: ${l.proprietario}`
          : 'Importado da planilha',
      });
    });
    if (registros.length > 0) await this.registroRepo.save(registros);

    return {
      unidadesCriadas: faltantes.length,
      registrosCriados: registros.length,
      registrosIgnorados,
      cobrancasCriadas: unidadesSemCobranca.length,
    };
  }

  // ─── Importação de planilha de unidades (imóvel + ocupante) ─────────────

  async importarUnidades(
    body: {
      clienteId?: number;
      clienteNome?: string;
      unidades?: UnidadeImportada[];
    },
    user: JwtPayload,
  ) {
    const clienteId = body.clienteId;
    if (!clienteId)
      throw new BadRequestException('Selecione um cliente antes de importar.');

    const clienteNome = body.clienteNome ?? null;
    const unidadesValidas = (body.unidades ?? []).filter(
      (u) => !!u.identificacao?.trim(),
    );

    if (unidadesValidas.length === 0) {
      return { unidadesCriadas: 0, unidadesExistentes: 0, contatosCriados: 0 };
    }

    const codigosUnicos = [
      ...new Set(unidadesValidas.map((u) => u.identificacao.trim())),
    ];

    const existentes = await this.repo.find({
      where: {
        tenantId: tenantIdOf(user),
        clienteId,
        deletedAt: IsNull(),
      } as FindOptionsWhere<UnidadeCobrancaEntity>,
    });
    const mapaUnidades = new Map<string, UnidadeCobrancaEntity>();
    for (const u of existentes)
      mapaUnidades.set(u.identificacaoUnidade.trim().toLowerCase(), u);

    const faltantes = codigosUnicos.filter(
      (c) => !mapaUnidades.has(c.toLowerCase()),
    );
    if (faltantes.length > 0) {
      const novas = faltantes.map((codigo) => {
        const unidadeRef = unidadesValidas.find(
          (u) => u.identificacao.trim().toLowerCase() === codigo.toLowerCase(),
        );
        const primeiroContato = unidadeRef?.contatos?.[0];
        return this.repo.create({
          tenantId: tenantIdOf(user),
          clienteId,
          clienteNome,
          identificacaoUnidade: codigo,
          nomeContato: primeiroContato?.nome ?? null,
          cpf: primeiroContato?.cpf ?? null,
          tipoContato: primeiroContato?.tipoContato ?? null,
          cep: primeiroContato?.cep ?? null,
          endereco: primeiroContato?.endereco ?? null,
          complemento: primeiroContato?.complemento ?? null,
          bairro: primeiroContato?.bairro ?? null,
          cidade: primeiroContato?.cidade ?? null,
          uf: primeiroContato?.uf ?? null,
          email: primeiroContato?.email ?? null,
          telefone: primeiroContato?.telefone ?? null,
          celular: primeiroContato?.celular ?? null,
          observacoes: primeiroContato?.observacoes ?? null,
        });
      });
      const criadas = await this.repo.save(novas);
      for (const u of criadas)
        mapaUnidades.set(u.identificacaoUnidade.trim().toLowerCase(), u);
    }

    // Evita duplicar contatos já cadastrados na unidade (mesma unidade +
    // nome + CPF + papel) — reimportar a mesma planilha não duplica.
    const unidadeIdsEnvolvidas = [
      ...new Set([...mapaUnidades.values()].map((u) => u.id)),
    ];
    const contatosExistentes = unidadeIdsEnvolvidas.length
      ? await this.contatoRepo.find({
          where: {
            unidadeId: In(unidadeIdsEnvolvidas),
            deletedAt: IsNull(),
          } as FindOptionsWhere<UnidadeCobrancaContatoEntity>,
        })
      : [];
    const chaveContato = (
      unidadeId: number,
      nome: string | null,
      cpf: string | null,
      tipo: string | null,
    ) =>
      `${unidadeId}|${(nome ?? '').trim().toLowerCase()}|${(cpf ?? '').trim().toLowerCase()}|${(tipo ?? '').trim().toLowerCase()}`;
    const jaCadastrados = new Set(
      contatosExistentes.map((c) =>
        chaveContato(c.unidadeId, c.nomeContato, c.cpf, c.tipoContato),
      ),
    );

    const novosContatos: UnidadeCobrancaContatoEntity[] = [];
    for (const u of unidadesValidas) {
      const unidade = mapaUnidades.get(u.identificacao.trim().toLowerCase());
      if (!unidade) continue;
      for (const c of u.contatos ?? []) {
        if (!c.nome?.trim()) continue;
        const chave = chaveContato(unidade.id, c.nome, c.cpf, c.tipoContato);
        if (jaCadastrados.has(chave)) continue;
        jaCadastrados.add(chave);
        novosContatos.push(
          this.contatoRepo.create({
            tenantId: tenantIdOf(user),
            unidadeId: unidade.id,
            nomeContato: c.nome.trim(),
            cpf: c.cpf,
            tipoContato: c.tipoContato,
            cep: c.cep,
            endereco: c.endereco,
            complemento: c.complemento,
            bairro: c.bairro,
            cidade: c.cidade,
            uf: c.uf,
            email: c.email,
            telefone: c.telefone,
            celular: c.celular,
            observacoes: c.observacoes,
          }),
        );
      }
    }
    if (novosContatos.length > 0) await this.contatoRepo.save(novosContatos);

    return {
      unidadesCriadas: faltantes.length,
      unidadesExistentes: codigosUnicos.length - faltantes.length,
      contatosCriados: novosContatos.length,
    };
  }

  // ─── Tarefas do cliente ─────────────────────────────────────────────────

  async findAllTarefas(
    user: JwtPayload,
    clienteId: number,
    cobrancaId?: number,
  ) {
    const tarefas = await this.tarefaRepo.find({
      where: {
        tenantId: tenantIdOf(user),
        clienteId,
        deletedAt: IsNull(),
        ...(cobrancaId ? { cobrancaId } : {}),
      } as FindOptionsWhere<CobrancaTarefaEntity>,
      order: { status: 'ASC', prazo: 'ASC', id: 'DESC' },
    });

    // Enriquece cada tarefa com a unidade da cobrança vinculada (quando
    // houver), para exibir/filtrar por "Unidade" na listagem geral.
    const cobrancaIds = [
      ...new Set(
        tarefas.map((t) => t.cobrancaId).filter((id): id is number => id != null),
      ),
    ];
    const cobrancas = cobrancaIds.length
      ? await this.cobrancaRepo.find({
          where: { id: In(cobrancaIds) } as FindOptionsWhere<CobrancaEntity>,
        })
      : [];
    const unidadeIdPorCobranca = new Map(
      cobrancas.map((c) => [c.id, c.unidadeCobrancaId]),
    );
    const unidadeIds = [
      ...new Set([
        ...cobrancas.map((c) => c.unidadeCobrancaId),
        ...tarefas
          .map((t) => t.unidadeCobrancaId)
          .filter((id): id is number => id != null),
      ]),
    ];
    const unidades = unidadeIds.length
      ? await this.repo.find({
          where: { id: In(unidadeIds) } as FindOptionsWhere<UnidadeCobrancaEntity>,
        })
      : [];
    const unidadeMap = new Map(unidades.map((u) => [u.id, u.identificacaoUnidade]));

    return tarefas.map((t) => {
      const unidadeId =
        t.unidadeCobrancaId ??
        (t.cobrancaId != null ? unidadeIdPorCobranca.get(t.cobrancaId) : null);
      return {
        ...t,
        unidade: unidadeId != null ? (unidadeMap.get(unidadeId) ?? null) : null,
      };
    });
  }

  createTarefa(body: Record<string, unknown>, user: JwtPayload) {
    if (!body.clienteId)
      throw new BadRequestException('Informe o cliente da tarefa.');
    if (!(body.titulo as string | undefined)?.trim())
      throw new BadRequestException('Informe o título da tarefa.');
    const entity = this.tarefaRepo.create({
      ...(stripProtectedFields(body) as Partial<CobrancaTarefaEntity>),
      tenantId: tenantIdOf(user),
      solicitante: (body.solicitante as string) || user.nome || null,
    });
    return this.tarefaRepo.save(entity);
  }

  createTarefasEmLote(
    body: {
      clienteId?: number;
      tarefas?: {
        titulo?: string;
        executor?: string | null;
        prazo?: string | null;
      }[];
    },
    user: JwtPayload,
  ) {
    if (!body.clienteId)
      throw new BadRequestException('Informe o cliente das tarefas.');
    const validas = (body.tarefas ?? []).filter((t) => !!t.titulo?.trim());
    if (validas.length === 0)
      throw new BadRequestException('Nenhuma tarefa para distribuir.');

    const entidades = validas.map((t) =>
      this.tarefaRepo.create({
        tenantId: tenantIdOf(user),
        clienteId: body.clienteId,
        titulo: t.titulo!.trim(),
        executor: t.executor || null,
        prazo: t.prazo || null,
      }),
    );
    return this.tarefaRepo.save(entidades);
  }

  private async findOneTarefa(id: number, user: JwtPayload) {
    const entity = await this.tarefaRepo.findOne({
      where: {
        id,
        tenantId: tenantIdOf(user),
        deletedAt: IsNull(),
      } as FindOptionsWhere<CobrancaTarefaEntity>,
    });
    if (!entity) throw new NotFoundException('Tarefa não encontrada');
    return entity;
  }

  async updateTarefa(
    id: number,
    body: Record<string, unknown>,
    user: JwtPayload,
  ) {
    const entity = await this.findOneTarefa(id, user);
    Object.assign(entity, stripProtectedFields(body));
    // A data de conclusão acompanha a mudança de status — marcada ao
    // concluir, limpa ao reabrir a tarefa.
    if ('status' in body) {
      entity.dataConclusao =
        body.status === 'concluida'
          ? new Date().toISOString().slice(0, 10)
          : null;
    }
    return this.tarefaRepo.save(entity);
  }

  async removeTarefa(id: number, user: JwtPayload): Promise<void> {
    await this.findOneTarefa(id, user);
    await this.tarefaRepo.softDelete(id);
  }

  async removeTarefasEmLote(ids: number[], user: JwtPayload): Promise<void> {
    if (!ids?.length) return;
    const tarefas = await this.tarefaRepo.find({
      where: {
        id: In(ids),
        tenantId: tenantIdOf(user),
        deletedAt: IsNull(),
      } as FindOptionsWhere<CobrancaTarefaEntity>,
    });
    if (!tarefas.length) return;
    await this.tarefaRepo.softDelete(tarefas.map((t) => t.id));
  }

  // ─── Cobranças (caso de cobrança de uma unidade) ─────────────────────────

  async findAllCobrancas(
    user: JwtPayload,
    filtros: {
      clienteId?: number;
      busca?: string;
      prazo?: string;
      status?: string;
      negociacao?: string;
      tipoCobranca?: string;
    },
  ) {
    const where = {
      tenantId: tenantIdOf(user),
      deletedAt: IsNull(),
      ...(filtros.clienteId ? { clienteId: filtros.clienteId } : {}),
      ...(filtros.negociacao ? { negociacao: filtros.negociacao } : {}),
      ...(filtros.tipoCobranca ? { tipoCobranca: filtros.tipoCobranca } : {}),
      ...(filtros.status === 'em_aberto' ? { situacao: 'aberta' } : {}),
      ...(filtros.status === 'encerradas' ? { situacao: 'encerrada' } : {}),
    } as FindOptionsWhere<CobrancaEntity>;

    // Mais recentes primeiro: uma cobrança recém-criada aparece logo na
    // primeira página, em vez de ir parar no fim de uma lista grande.
    const cobrancas = await this.cobrancaRepo.find({
      where,
      order: { dataAbertura: 'DESC', id: 'DESC' },
    });

    const unidadeIds = [...new Set(cobrancas.map((c) => c.unidadeCobrancaId))];
    const unidades = unidadeIds.length
      ? await this.repo.find({
          where: {
            id: In(unidadeIds),
          } as FindOptionsWhere<UnidadeCobrancaEntity>,
        })
      : [];
    const unidadeMap = new Map(unidades.map((u) => [u.id, u]));

    const cobrancaIds = cobrancas.map((c) => c.id);

    // "Último contato" mostra o detalhamento do contato mais recente, não a
    // data — a data ainda fica em `ultimoContato` para ordenação/filtros.
    const contatosBrutos = cobrancaIds.length
      ? await this.historicoContatoRepo.find({
          where: {
            cobrancaId: In(cobrancaIds),
            tenantId: tenantIdOf(user),
            deletedAt: IsNull(),
          } as FindOptionsWhere<CobrancaHistoricoContatoEntity>,
          order: { data: 'DESC', id: 'DESC' },
        })
      : [];
    const ultimoDetalhamentoPorCobranca = new Map<number, string>();
    for (const c of contatosBrutos) {
      if (!ultimoDetalhamentoPorCobranca.has(c.cobrancaId)) {
        ultimoDetalhamentoPorCobranca.set(c.cobrancaId, c.detalhamento);
      }
    }
    const registrosBrutos = cobrancaIds.length
      ? await this.registroRepo.find({
          where: {
            cobrancaId: In(cobrancaIds),
            deletedAt: IsNull(),
          } as FindOptionsWhere<RegistroCobrancaEntity>,
        })
      : [];
    // Débitos consolidados numa negociação saem da conta — quem passa a
    // valer é a parcela gerada para eles, não o débito original.
    const registros = registrosBrutos.filter(
      (r) => !(r.tipoRegistro === 'debito' && r.negociacaoId != null),
    );
    const registrosPorCobranca = new Map<number, RegistroCobrancaEntity[]>();
    for (const r of registros) {
      if (r.cobrancaId == null) continue;
      const lista = registrosPorCobranca.get(r.cobrancaId) ?? [];
      lista.push(r);
      registrosPorCobranca.set(r.cobrancaId, lista);
    }
    // Quantos débitos originais já foram incluídos em algum acordo, por
    // cobrança — usado para exibir "Com Acordo (N)" na listagem.
    const debitosComAcordoPorCobranca = new Map<number, number>();
    for (const r of registrosBrutos) {
      if (r.cobrancaId == null) continue;
      if (r.tipoRegistro !== 'debito' || r.negociacaoId == null) continue;
      debitosComAcordoPorCobranca.set(
        r.cobrancaId,
        (debitosComAcordoPorCobranca.get(r.cobrancaId) ?? 0) + 1,
      );
    }
    // "Inadimplências" conta todos os débitos originais da cobrança, com ou
    // sem acordo — só não conta as parcelas geradas por uma negociação.
    const totalDebitosPorCobranca = new Map<number, number>();
    for (const r of registrosBrutos) {
      if (r.cobrancaId == null) continue;
      if (r.tipoRegistro !== 'debito') continue;
      totalDebitosPorCobranca.set(
        r.cobrancaId,
        (totalDebitosPorCobranca.get(r.cobrancaId) ?? 0) + 1,
      );
    }

    const hoje = new Date();
    let resultado = cobrancas.map((c) => {
      const unidade = unidadeMap.get(c.unidadeCobrancaId);
      const debitos = registrosPorCobranca.get(c.id) ?? [];
      const valorTotal = debitos.reduce((soma, d) => soma + Number(d.valor), 0);
      // Dias em atraso conta a partir do vencimento mais antigo em aberto,
      // não da data em que o caso de cobrança foi criado no sistema.
      const dataVencimento = debitos.length
        ? debitos.reduce(
            (maisAntigo, d) =>
              d.vencimento < maisAntigo ? d.vencimento : maisAntigo,
            debitos[0].vencimento,
          )
        : c.dataAbertura;
      const dias = Math.max(
        0,
        Math.floor(
          (hoje.getTime() - new Date(dataVencimento + 'T00:00:00').getTime()) /
            86400000,
        ),
      );
      return {
        ...c,
        unidade: unidade?.identificacaoUnidade ?? null,
        proprietario: unidade?.nomeContato ?? null,
        telefone: unidade?.telefone ?? null,
        celular: unidade?.celular ?? null,
        negociacao: c.negociacao ?? 'sem_acordo',
        dataVencimento,
        dias,
        valorTotal,
        inadimplencias: totalDebitosPorCobranca.get(c.id) ?? 0,
        debitosComAcordo: debitosComAcordoPorCobranca.get(c.id) ?? 0,
        ultimoContatoDetalhamento: ultimoDetalhamentoPorCobranca.get(c.id) ?? null,
      };
    });

    const minDias: Record<string, number> = {
      mais_30: 30,
      mais_40: 40,
      mais_45: 45,
      mais_60: 60,
      mais_90: 90,
    };
    const min = filtros.prazo ? minDias[filtros.prazo] : undefined;
    if (min != null) resultado = resultado.filter((c) => c.dias >= min);

    if (filtros.busca) {
      const q = filtros.busca.toLowerCase();
      resultado = resultado.filter((c) =>
        [c.unidade ?? '', c.proprietario ?? ''].some((f) =>
          f.toLowerCase().includes(q),
        ),
      );
    }

    resultado = resultado.sort((a, b) =>
      (a.unidade ?? '').localeCompare(b.unidade ?? '', 'pt-BR', {
        numeric: true,
        sensitivity: 'base',
      }),
    );

    return resultado;
  }

  async createCobranca(body: Record<string, unknown>, user: JwtPayload) {
    if (!body.clienteId) throw new BadRequestException('Informe o cliente.');
    if (!body.unidadeCobrancaId)
      throw new BadRequestException('Informe a unidade.');
    const entity = this.cobrancaRepo.create({
      ...(stripProtectedFields(body) as Partial<CobrancaEntity>),
      tenantId: tenantIdOf(user),
      dataAbertura:
        (body.dataAbertura as string) || new Date().toISOString().slice(0, 10),
      situacao: (body.situacao as string) || 'aberta',
      negociacao: (body.negociacao as string) || 'sem_acordo',
    });
    return this.cobrancaRepo.save(entity);
  }

  private async findOneCobranca(id: number, user: JwtPayload) {
    const entity = await this.cobrancaRepo.findOne({
      where: {
        id,
        tenantId: tenantIdOf(user),
        deletedAt: IsNull(),
      } as FindOptionsWhere<CobrancaEntity>,
    });
    if (!entity) throw new NotFoundException('Cobrança não encontrada');
    return entity;
  }

  async updateCobranca(
    id: number,
    body: Record<string, unknown>,
    user: JwtPayload,
  ) {
    const entity = await this.findOneCobranca(id, user);
    Object.assign(entity, stripProtectedFields(body));
    if (!entity.negociacao) entity.negociacao = 'sem_acordo';
    return this.cobrancaRepo.save(entity);
  }

  // ─── Histórico de contatos da cobrança ───────────────────────────────────

  async findAllHistoricoContatos(cobrancaId: number, user: JwtPayload) {
    await this.findOneCobranca(cobrancaId, user);
    return this.historicoContatoRepo.find({
      where: {
        cobrancaId,
        tenantId: tenantIdOf(user),
        deletedAt: IsNull(),
      } as FindOptionsWhere<CobrancaHistoricoContatoEntity>,
      order: { data: 'DESC', id: 'DESC' },
    });
  }

  async createHistoricoContato(
    body: Record<string, unknown>,
    user: JwtPayload,
  ) {
    if (!body.cobrancaId) throw new BadRequestException('Informe a cobrança.');
    if (!body.data) throw new BadRequestException('Informe a data do contato.');
    if (!(body.detalhamento as string | undefined)?.trim())
      throw new BadRequestException('Informe o detalhamento do contato.');
    await this.findOneCobranca(Number(body.cobrancaId), user);
    const entity = this.historicoContatoRepo.create({
      tenantId: tenantIdOf(user),
      cobrancaId: Number(body.cobrancaId),
      data: body.data as string,
      horario: (body.horario as string) || null,
      detalhamento: body.detalhamento as string,
      operador: (body.operador as string) || user.nome || null,
    });
    const salvo = await this.historicoContatoRepo.save(entity);
    await this.atualizarUltimoContato(entity.cobrancaId, user);
    return salvo;
  }

  // "Último contato" da cobrança reflete a data mais recente registrada no
  // histórico de contatos — recalculado após criar, editar ou remover.
  private async atualizarUltimoContato(
    cobrancaId: number,
    user: JwtPayload,
  ): Promise<void> {
    const maisRecente = await this.historicoContatoRepo.findOne({
      where: {
        cobrancaId,
        tenantId: tenantIdOf(user),
        deletedAt: IsNull(),
      } as FindOptionsWhere<CobrancaHistoricoContatoEntity>,
      order: { data: 'DESC' },
    });
    await this.cobrancaRepo.update(
      { id: cobrancaId } as FindOptionsWhere<CobrancaEntity>,
      { ultimoContato: maisRecente?.data ?? null },
    );
  }

  private async findOneHistoricoContato(id: number, user: JwtPayload) {
    const entity = await this.historicoContatoRepo.findOne({
      where: {
        id,
        tenantId: tenantIdOf(user),
        deletedAt: IsNull(),
      } as FindOptionsWhere<CobrancaHistoricoContatoEntity>,
    });
    if (!entity)
      throw new NotFoundException('Registro de contato não encontrado');
    return entity;
  }

  async updateHistoricoContato(
    id: number,
    body: Record<string, unknown>,
    user: JwtPayload,
  ) {
    const entity = await this.findOneHistoricoContato(id, user);
    if (body.data) entity.data = body.data as string;
    if ('horario' in body) entity.horario = (body.horario as string) || null;
    if (body.detalhamento) entity.detalhamento = body.detalhamento as string;
    if ('operador' in body) entity.operador = (body.operador as string) || null;
    const salvo = await this.historicoContatoRepo.save(entity);
    await this.atualizarUltimoContato(entity.cobrancaId, user);
    return salvo;
  }

  async removeHistoricoContato(id: number, user: JwtPayload): Promise<void> {
    const entity = await this.findOneHistoricoContato(id, user);
    await this.historicoContatoRepo.softDelete(id);
    await this.atualizarUltimoContato(entity.cobrancaId, user);
  }
}
