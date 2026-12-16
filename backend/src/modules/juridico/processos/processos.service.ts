/*
 * ProcessosService — cadastro de processos do Jurídico: dados, partes (clientes e
 * contrários), advogados, valores, encerramento e captura pelo robô.
 * Cada cliente tem o próprio banco: as consultas não filtram por cliente.
 */
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, EntityManager, Repository } from 'typeorm';
import { stripProtectedFields } from 'src/common/tenant';
import { assertAdministrador } from 'src/modules/auth/full-access';
import { JwtPayload } from 'src/modules/auth/interfaces/jwt-payload.interface';
import { consultar } from '../consultar';
import { HonorariosService } from '../honorarios/honorarios.service';
import { PastasAutomaticasService } from '../pastas-automaticas/pastas-automaticas.service';
import { ProcessoEntity } from './processo.entity';
import { ProcessoParteEntity, Polo } from './processo-parte.entity';
import { ProcessoAdvogadoEntity } from './processo-advogado.entity';
import { ConfigCampoProcessoEntity } from './config-campo.entity';
import {
  CAMPOS_PROCESSO,
  CAMPOS_SEMPRE_VISIVEIS,
  CampoProcesso,
  TABELAS_DO_PROCESSO,
} from './campos-processo';
import {
  AdvogadoProcessoDto,
  ListarProcessosDto,
  ParteDto,
  ProcessoDto,
  SalvarConfigCamposDto,
  UpdateParteDto,
  UpdateProcessoDto,
} from './dto/processo.dto';

/** Escapa % e _ para a busca com ILIKE. */
const like = (s: string) => `%${s.replace(/[\\%_]/g, '\\$&')}%`;

/** Transforma a recusa do banco (pasta/número/pessoa repetidos) em mensagem clara. */
function traduzirRepetido(err: unknown): never {
  const e = err as {
    code?: string;
    constraint?: string;
    driverError?: { constraint?: string };
  };
  const nome = e.constraint ?? e.driverError?.constraint ?? '';
  if (e.code === '23505') {
    if (nome.includes('pasta'))
      throw new ConflictException('Já existe um processo com esta pasta.');
    if (nome.includes('numero'))
      throw new ConflictException('Já existe um processo com este número.');
    if (nome.includes('principal'))
      throw new ConflictException(
        'Este polo já tem um participante principal.',
      );
    if (nome.includes('advogado'))
      throw new ConflictException('Este advogado já está no processo.');
    throw new ConflictException('Esta pessoa já está neste lado do processo.');
  }
  throw err;
}

@Injectable()
export class ProcessosService {
  constructor(
    @InjectRepository(ProcessoEntity)
    private readonly repo: Repository<ProcessoEntity>,
    @InjectRepository(ProcessoParteEntity)
    private readonly partes: Repository<ProcessoParteEntity>,
    @InjectRepository(ProcessoAdvogadoEntity)
    private readonly advogados: Repository<ProcessoAdvogadoEntity>,
    @InjectRepository(ConfigCampoProcessoEntity)
    private readonly config: Repository<ConfigCampoProcessoEntity>,
    private readonly pastas: PastasAutomaticasService,
    private readonly honorarios: HonorariosService,
  ) {}

  // ─── Lista ──────────────────────────────────────────────────────────────────

  async listar(f: ListarProcessosDto) {
    const { page = 1, limit = 20 } = f;
    const qb = this.repo
      .createQueryBuilder('p')
      .leftJoin('p.foro', 'foro')
      .leftJoin(
        ProcessoParteEntity,
        'pc',
        "pc.processo_id = p.id AND pc.polo = 'cliente' AND pc.principal",
      )
      .leftJoin('pc.pessoa', 'cli')
      .leftJoin(
        ProcessoParteEntity,
        'pa',
        "pa.processo_id = p.id AND pa.polo = 'contraria' AND pa.principal",
      )
      .leftJoin('pa.pessoa', 'adv');

    const situacao = f.situacao ?? 'ativos';
    if (situacao === 'excluidos')
      qb.withDeleted().andWhere('p.deleted_at IS NOT NULL');
    else if (situacao === 'encerrados')
      qb.andWhere('p.data_encerramento IS NOT NULL');
    else if (situacao === 'ativos') qb.andWhere('p.data_encerramento IS NULL');

    if (f.origem) qb.andWhere('p.origem = :origem', { origem: f.origem });
    if (f.tipo) qb.andWhere('p.tipo = :tipo', { tipo: f.tipo });
    if (f.captura)
      qb.andWhere('p.captura_robo = :cap', { cap: f.captura === 'marcados' });
    for (const campo of [
      'grupoId',
      'foroId',
      'acaoId',
      'materiaId',
      'situacaoId',
      'classificacaoId',
      'areaId',
      'execucaoId',
    ] as const) {
      if (f[campo])
        qb.andWhere(`p.${campo} = :${campo}`, { [campo]: f[campo] });
    }
    if (f.uf) qb.andWhere('p.uf = :uf', { uf: f.uf });
    if (f.cidadeOrigem)
      qb.andWhere('p.cidade_origem ILIKE :cid', { cid: like(f.cidadeOrigem) });
    if (f.objeto) qb.andWhere('p.objeto ILIKE :obj', { obj: like(f.objeto) });
    if (f.advogadoId)
      qb.andWhere(
        'EXISTS (SELECT 1 FROM jur_processo_advogados a WHERE a.processo_id = p.id AND a.advogado_id = :advId)',
        { advId: f.advogadoId },
      );
    if (f.clienteId)
      qb.andWhere(
        "EXISTS (SELECT 1 FROM jur_processo_partes x WHERE x.processo_id = p.id AND x.polo = 'cliente' AND x.pessoa_id = :cliId)",
        { cliId: f.clienteId },
      );

    const busca = f.busca?.trim();
    if (busca) {
      const digitos = busca.replace(/\D/g, '');
      qb.andWhere(
        new Brackets((w) => {
          w.where('p.pasta ILIKE :b', { b: like(busca) })
            .orWhere('p.numero ILIKE :b')
            .orWhere(
              `EXISTS (SELECT 1 FROM jur_processo_partes x JOIN pessoas pe ON pe.id = x.pessoa_id
                        WHERE x.processo_id = p.id AND pe.nome ILIKE :b)`,
            );
          if (digitos.length >= 4)
            w.orWhere(`regexp_replace(p.numero, '[^0-9]', '', 'g') LIKE :dig`, {
              dig: `%${digitos}%`,
            });
        }),
      );
    }

    const total = await qb.getCount();
    const colunas: Record<string, string> = {
      pasta: 'p.pasta',
      numero: 'p.numero',
      cliente: 'cli.nome',
      adverso: 'adv.nome',
      foro: 'foro.descricao',
      id: 'p.id',
    };
    const direcao = f.direcao === 'desc' ? 'DESC' : 'ASC';
    const ordem = f.ordem ?? 'id';
    const linhas = await qb
      .select([
        'p.id AS id',
        'p.pasta AS pasta',
        'p.numero AS numero',
        'p.tipo AS tipo',
        'p.origem AS origem',
        'p.captura_robo AS "capturaRobo"',
        'p.data_encerramento AS "dataEncerramento"',
        'p.deleted_at AS "excluidoEm"',
        'foro.descricao AS foro',
        'foro.orgao AS orgao',
        'cli.nome AS cliente',
        'adv.nome AS adverso',
      ])
      .orderBy(
        colunas[ordem],
        ordem === 'id' && !f.ordem ? 'DESC' : direcao,
        'NULLS LAST',
      )
      .addOrderBy('p.id', 'DESC')
      .offset((page - 1) * limit)
      .limit(limit)
      .getRawMany();

    return {
      data: linhas,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  // ─── Um processo ────────────────────────────────────────────────────────────

  async buscar(id: number) {
    const processo = await this.repo.findOne({
      where: { id },
      relations: { foro: true },
    });
    if (!processo) throw new NotFoundException('Processo não encontrado');
    const [partes, advogados] = await Promise.all([
      this.partes
        .createQueryBuilder('x')
        .leftJoin('x.pessoa', 'pe')
        .addSelect([
          'pe.id',
          'pe.nome',
          'pe.cpfCnpj',
          'pe.tipo',
          'pe.telefone',
          'pe.celular',
        ])
        .where('x.processo_id = :id', { id })
        .orderBy('x.polo')
        .addOrderBy('x.principal', 'DESC')
        .addOrderBy('x.id')
        .getMany(),
      this.advogados
        .createQueryBuilder('a')
        .leftJoin('a.advogado', 'ad')
        .addSelect(['ad.id', 'ad.nome', 'ad.oab'])
        .where('a.processo_id = :id', { id })
        .orderBy('a.id')
        .getMany(),
    ]);
    return { ...processo, partes, advogados };
  }

  /** Pasta, número e partes principais: cabeçalho das telas de andamentos e prazos. */
  async resumo(id: number) {
    const [p] = await consultar<{
      id: number;
      pasta: string | null;
      numero: string | null;
      uf: string | null;
      cliente: string | null;
      adverso: string | null;
    }>(
      this.repo.manager,
      `SELECT p.id, p.pasta, p.numero, p.uf,
              (SELECT pe.nome FROM jur_processo_partes x JOIN pessoas pe ON pe.id = x.pessoa_id
                WHERE x.processo_id = p.id AND x.polo = 'cliente' AND x.principal) AS cliente,
              (SELECT pe.nome FROM jur_processo_partes x JOIN pessoas pe ON pe.id = x.pessoa_id
                WHERE x.processo_id = p.id AND x.polo = 'contraria' AND x.principal) AS adverso
         FROM jur_processos p WHERE p.id = $1 AND p.deleted_at IS NULL`,
      [id],
    );
    if (!p) throw new NotFoundException('Processo não encontrado');
    return p;
  }

  private async existe(id: number, m?: EntityManager): Promise<ProcessoEntity> {
    const p = await (m ?? this.repo.manager)
      .getRepository(ProcessoEntity)
      .findOne({ where: { id } });
    if (!p) throw new NotFoundException('Processo não encontrado');
    return p;
  }

  async criar(dto: ProcessoDto) {
    const { pastaAutomatica, ...dados } = stripProtectedFields(dto);
    await this.conferirReferencias(dados);
    try {
      const id = await this.repo.manager.transaction(async (m) => {
        const processo = m.create(
          ProcessoEntity,
          dados as Partial<ProcessoEntity>,
        );
        if (!processo.pasta && pastaAutomatica)
          processo.pasta = await this.pastas.reservarProxima(m);
        return (await m.save(processo)).id;
      });
      return this.buscar(id);
    } catch (err) {
      traduzirRepetido(err);
    }
  }

  async atualizar(id: number, dto: UpdateProcessoDto) {
    const processo = await this.existe(id);
    const { pastaAutomatica, ...dados } = stripProtectedFields(dto);
    await this.conferirReferencias(dados);
    try {
      await this.repo.manager.transaction(async (m) => {
        Object.assign(processo, dados);
        if (!processo.pasta && pastaAutomatica)
          processo.pasta = await this.pastas.reservarProxima(m);
        await m.save(processo);
      });
    } catch (err) {
      traduzirRepetido(err);
    }
    // Com o valor da liquidação, nasce a parcela de êxito dos contratos de honorários.
    if (Number(processo.valorLiquidacao) > 0)
      await this.honorarios.gerarExitoDoProcesso(id);
    return this.buscar(id);
  }

  async remover(id: number): Promise<void> {
    await this.existe(id);
    await this.repo.softDelete({ id });
  }

  /** Encerrar = desativar o processo (sai da lista de ativos). Reabrir desfaz. */
  async encerrar(id: number, encerrado: boolean, data?: string) {
    const processo = await this.existe(id);
    processo.dataEncerramento = encerrado
      ? (data ?? new Date().toISOString().slice(0, 10))
      : null;
    await this.repo.save(processo);
    return { id, dataEncerramento: processo.dataEncerramento };
  }

  async marcarCaptura(id: number, capturaRobo: boolean) {
    const processo = await this.existe(id);
    processo.capturaRobo = capturaRobo;
    await this.repo.save(processo);
    return { id, capturaRobo };
  }

  /**
   * Confere se cada lista aponta para um registro que existe e é da tabela certa
   * (ex.: "Ação" só aceita item de Tipos de Ação).
   */
  private async conferirReferencias(dados: Partial<ProcessoDto>) {
    const itens = Object.entries(TABELAS_DO_PROCESSO)
      .map(([campo, tipo]) => ({
        campo,
        tipo,
        id: dados[campo as keyof ProcessoDto] as number | null | undefined,
      }))
      .filter(
        (
          x,
        ): x is {
          campo: string;
          tipo: (typeof TABELAS_DO_PROCESSO)[keyof typeof TABELAS_DO_PROCESSO];
          id: number;
        } => !!x.id,
      );
    const m = this.repo.manager;
    if (itens.length) {
      const achados = await consultar<{ id: number; tipo: string }>(
        m,

        `SELECT id, tipo FROM tabelas_itens WHERE id = ANY($1::int[]) AND deleted_at IS NULL`,
        [itens.map((x) => x.id)],
      );
      for (const x of itens) {
        if (!achados.some((a) => a.id === x.id && a.tipo === x.tipo))
          throw new BadRequestException(
            `Item inválido em "${this.rotuloDoCampo(x.campo)}".`,
          );
      }
    }
    const conferir = async (sql: string, valor: unknown, campo: string) => {
      if (!valor) return;
      const r = await consultar(m, sql, [valor]);
      if (!r.length)
        throw new BadRequestException(
          `Item inválido em "${this.rotuloDoCampo(campo)}".`,
        );
    };
    await conferir(
      `SELECT 1 FROM jur_foros WHERE id = $1 AND deleted_at IS NULL`,
      dados.foroId,
      'foroId',
    );
    await conferir(
      `SELECT 1 FROM advogados_contrarios WHERE id = $1`,
      dados.advogadoContrarioId,
      'advogadoContrarioId',
    );
    await conferir(
      `SELECT 1 FROM users WHERE id = $1 AND deleted_at IS NULL`,
      dados.gestorId,
      'gestorId',
    );
  }

  private rotuloDoCampo(campo: string) {
    const chave = campo.replace(/Id$/, '') as CampoProcesso;
    return CAMPOS_PROCESSO[chave] ?? campo;
  }

  // ─── Partes (clientes e contrários) ─────────────────────────────────────────

  async adicionarParte(processoId: number, dto: ParteDto) {
    await this.existe(processoId);
    await this.conferirPessoaEQualificacao(dto.pessoaId, dto.qualificacaoId);
    try {
      return await this.repo.manager.transaction(async (m) => {
        const repo = m.getRepository(ProcessoParteEntity);
        const jaTemPrincipal = await repo.exists({
          where: { processoId, polo: dto.polo, principal: true },
        });
        // O primeiro participante de cada lado vira o principal (é o que aparece nas listas).
        const principal = dto.principal || !jaTemPrincipal;
        if (principal && jaTemPrincipal)
          await this.tirarPrincipal(m, processoId, dto.polo);
        const parte = repo.create({
          ...stripProtectedFields(dto),
          processoId,
          principal,
        });
        return repo.save(parte);
      });
    } catch (err) {
      traduzirRepetido(err);
    }
  }

  async atualizarParte(
    processoId: number,
    parteId: number,
    dto: UpdateParteDto,
  ) {
    const parte = await this.parte(processoId, parteId);
    if (dto.pessoaId || dto.qualificacaoId)
      await this.conferirPessoaEQualificacao(
        dto.pessoaId ?? parte.pessoaId,
        dto.qualificacaoId,
      );
    try {
      return await this.repo.manager.transaction(async (m) => {
        const polo = dto.polo ?? parte.polo;
        if (dto.principal && !(parte.principal && polo === parte.polo))
          await this.tirarPrincipal(m, processoId, polo);
        // Não deixa o lado ficar sem principal ao desmarcar a caixa.
        const { principal, ...resto } = stripProtectedFields(dto);
        Object.assign(parte, resto);
        if (principal) parte.principal = true;
        return m.getRepository(ProcessoParteEntity).save(parte);
      });
    } catch (err) {
      traduzirRepetido(err);
    }
  }

  async removerParte(processoId: number, parteId: number): Promise<void> {
    const parte = await this.parte(processoId, parteId);
    await this.repo.manager.transaction(async (m) => {
      const repo = m.getRepository(ProcessoParteEntity);
      await repo.delete({ id: parte.id });
      if (!parte.principal) return;
      // Saiu o principal: o participante mais antigo do mesmo lado assume.
      const proximo = await repo.findOne({
        where: { processoId, polo: parte.polo },
        order: { id: 'ASC' },
      });
      if (proximo) await repo.update({ id: proximo.id }, { principal: true });
    });
  }

  private async parte(processoId: number, parteId: number) {
    const parte = await this.partes.findOne({
      where: { id: parteId, processoId },
    });
    if (!parte)
      throw new NotFoundException('Participante não encontrado neste processo');
    return parte;
  }

  private async tirarPrincipal(
    m: EntityManager,
    processoId: number,
    polo: Polo,
  ) {
    await m
      .getRepository(ProcessoParteEntity)
      .update({ processoId, polo, principal: true }, { principal: false });
  }

  private async conferirPessoaEQualificacao(
    pessoaId: number,
    qualificacaoId?: number | null,
  ) {
    const m = this.repo.manager;
    const pessoa = await consultar(
      m,

      `SELECT 1 FROM pessoas WHERE id = $1 AND deleted_at IS NULL`,
      [pessoaId],
    );
    if (!pessoa.length)
      throw new BadRequestException('Pessoa não encontrada no cadastro.');
    if (qualificacaoId) {
      const q = await consultar(
        m,

        `SELECT 1 FROM tabelas_itens WHERE id = $1 AND tipo = 'qualificacoes' AND deleted_at IS NULL`,
        [qualificacaoId],
      );
      if (!q.length) throw new BadRequestException('Qualificação inválida.');
    }
  }

  // ─── Advogados ──────────────────────────────────────────────────────────────

  async adicionarAdvogado(processoId: number, dto: AdvogadoProcessoDto) {
    await this.existe(processoId);
    await this.conferirAdvogado(dto.advogadoId);
    try {
      return await this.advogados.save(
        this.advogados.create({ ...stripProtectedFields(dto), processoId }),
      );
    } catch (err) {
      traduzirRepetido(err);
    }
  }

  async atualizarAdvogado(
    processoId: number,
    vinculoId: number,
    dto: Partial<AdvogadoProcessoDto>,
  ) {
    const vinculo = await this.vinculoAdvogado(processoId, vinculoId);
    if (dto.advogadoId) await this.conferirAdvogado(dto.advogadoId);
    Object.assign(vinculo, stripProtectedFields(dto));
    try {
      return await this.advogados.save(vinculo);
    } catch (err) {
      traduzirRepetido(err);
    }
  }

  async removerAdvogado(processoId: number, vinculoId: number): Promise<void> {
    await this.vinculoAdvogado(processoId, vinculoId);
    await this.advogados.delete({ id: vinculoId });
  }

  private async vinculoAdvogado(processoId: number, vinculoId: number) {
    const v = await this.advogados.findOne({
      where: { id: vinculoId, processoId },
    });
    if (!v)
      throw new NotFoundException('Advogado não encontrado neste processo');
    return v;
  }

  private async conferirAdvogado(advogadoId: number) {
    const r = await consultar(
      this.repo.manager,

      `SELECT 1 FROM advogados WHERE id = $1`,
      [advogadoId],
    );
    if (!r.length)
      throw new BadRequestException('Advogado não encontrado no cadastro.');
  }

  // ─── Rótulos e visibilidade dos campos ──────────────────────────────────────

  async configCampos() {
    const salvos = await this.config.find();
    return (Object.keys(CAMPOS_PROCESSO) as CampoProcesso[]).map((campo) => {
      const s = salvos.find((x) => x.campo === campo);
      return {
        campo,
        rotuloPadrao: CAMPOS_PROCESSO[campo],
        rotulo: s?.rotulo || CAMPOS_PROCESSO[campo],
        visivel: CAMPOS_SEMPRE_VISIVEIS.includes(campo)
          ? true
          : (s?.visivel ?? true),
        sempreVisivel: CAMPOS_SEMPRE_VISIVEIS.includes(campo),
      };
    });
  }

  async salvarConfigCampos(dto: SalvarConfigCamposDto, user: JwtPayload) {
    assertAdministrador(user, 'os campos do cadastro de processos');
    const validos = dto.campos.filter(
      (c): c is typeof c & { campo: CampoProcesso } =>
        c.campo in CAMPOS_PROCESSO,
    );
    if (validos.length !== dto.campos.length)
      throw new BadRequestException('Campo desconhecido.');
    await this.config.upsert(
      validos.map((c) => ({
        campo: c.campo,
        // Rótulo igual ao padrão não precisa ser guardado.
        rotulo:
          c.rotulo && c.rotulo.trim() !== CAMPOS_PROCESSO[c.campo]
            ? c.rotulo.trim()
            : null,
        visivel: CAMPOS_SEMPRE_VISIVEIS.includes(c.campo) ? true : c.visivel,
      })),
      ['campo'],
    );
    return this.configCampos();
  }
}
