/*
 * PrazosService — prazos judiciais: cálculo do prazo fatal em dias úteis, lista com
 * filtros (situação, período, executor, compromisso, UF), cumprimento, aviso por e-mail
 * e os prazos que aparecem na Agenda.
 * Cada cliente tem o próprio banco: as consultas não filtram por cliente.
 */
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, Repository } from 'typeorm';
import { stripProtectedFields } from 'src/common/tenant';
import { JwtPayload } from 'src/modules/auth/interfaces/jwt-payload.interface';
import { AvisosJuridicoService, montarEmail } from '../avisos.service';
import { consultar } from '../consultar';
import { ProcessosService } from '../processos/processos.service';
import { PrazoEntity } from './prazo.entity';
import { calendarioForense, somarDiasUteis } from './dias-uteis';
import type { EventoCalendario } from './dias-uteis';
import {
  AvisoPrazoDto,
  CumprimentoDto,
  ListarPrazosDto,
  PrazoDto,
  UpdatePrazoDto,
} from './dto/prazo.dto';

const like = (s: string) => `%${s.replace(/[\\%_]/g, '\\$&')}%`;
const dataBr = (iso: string | null) =>
  iso ? iso.slice(0, 10).split('-').reverse().join('/') : '';
/** "Hoje" no horário de Brasília, calculado pelo banco. */
const HOJE = `(now() AT TIME ZONE 'America/Sao_Paulo')::date`;

/** Linha da lista de prazos (e do prazo aberto na janela). */
export interface LinhaPrazo {
  id: number;
  processoId: number;
  pasta: string | null;
  numero: string | null;
  cliente: string | null;
  adverso: string | null;
  compromisso: string | null;
  compromissoId: number | null;
  executor: string | null;
  executorId: string | null;
  dataInicial: string | null;
  dias: number | null;
  prazoFatal: string;
  horarioFatal: string | null;
  prazoDesejado: string | null;
  horarioDesejado: string | null;
  cumpridoEm: string | null;
  cumprimentoObs: string | null;
  cor: string | null;
  detalhamento: string | null;
  publicacaoId: number | null;
  atrasado: boolean;
}

@Injectable()
export class PrazosService {
  constructor(
    @InjectRepository(PrazoEntity)
    private readonly repo: Repository<PrazoEntity>,
    private readonly processos: ProcessosService,
    private readonly avisos: AvisosJuridicoService,
  ) {}

  // ─── Cálculo ────────────────────────────────────────────────────────────────

  /** Prazo fatal: data inicial + dias úteis, pelo calendário de feriados do cliente. */
  async calcular(dataInicial: string, dias: number) {
    const eventos = await consultar<EventoCalendario>(
      this.repo.manager,
      `SELECT dia, evento FROM eventos`,
    );
    const prazoFatal = somarDiasUteis(
      dataInicial,
      dias,
      calendarioForense(eventos),
    );
    return { dataInicial, dias, prazoFatal };
  }

  // ─── Lista ──────────────────────────────────────────────────────────────────

  private consulta() {
    return this.repo
      .createQueryBuilder('z')
      .innerJoin('z.processo', 'p')
      .leftJoin('users', 'u', 'u.id = z.executor_id')
      .leftJoin('tabelas_itens', 'c', 'c.id = z.compromisso_id')
      .leftJoin(
        'jur_processo_partes',
        'pc',
        "pc.processo_id = p.id AND pc.polo = 'cliente' AND pc.principal",
      )
      .leftJoin('pessoas', 'cli', 'cli.id = pc.pessoa_id')
      .leftJoin(
        'jur_processo_partes',
        'pa',
        "pa.processo_id = p.id AND pa.polo = 'contraria' AND pa.principal",
      )
      .leftJoin('pessoas', 'adv', 'adv.id = pa.pessoa_id')
      .where('p.deleted_at IS NULL');
  }

  private campos() {
    return [
      'z.id AS id',
      'z.processo_id AS "processoId"',
      'p.pasta AS pasta',
      'p.numero AS numero',
      'cli.nome AS cliente',
      'adv.nome AS adverso',
      'c.descricao AS compromisso',
      'z.compromisso_id AS "compromissoId"',
      'u.nome AS executor',
      'z.executor_id AS "executorId"',
      `to_char(z.data_inicial, 'YYYY-MM-DD') AS "dataInicial"`,
      'z.dias AS dias',
      `to_char(z.prazo_fatal, 'YYYY-MM-DD') AS "prazoFatal"`,
      `to_char(z.horario_fatal, 'HH24:MI') AS "horarioFatal"`,
      `to_char(z.prazo_desejado, 'YYYY-MM-DD') AS "prazoDesejado"`,
      `to_char(z.horario_desejado, 'HH24:MI') AS "horarioDesejado"`,
      `to_char(z.cumprido_em, 'YYYY-MM-DD') AS "cumpridoEm"`,
      'z.cumprimento_obs AS "cumprimentoObs"',
      'z.cor AS cor',
      'z.detalhamento AS detalhamento',
      'z.publicacao_id AS "publicacaoId"',
      `(z.cumprido_em IS NULL AND z.prazo_fatal < ${HOJE}) AS atrasado`,
    ];
  }

  async listar(f: ListarPrazosDto) {
    const { page = 1, limit = 20 } = f;
    const qb = this.consulta();
    const situacao = f.situacao ?? 'abertos';
    if (situacao === 'cumpridos') qb.andWhere('z.cumprido_em IS NOT NULL');
    else if (situacao !== 'todos') qb.andWhere('z.cumprido_em IS NULL');
    if (situacao === 'atrasados') qb.andWhere(`z.prazo_fatal < ${HOJE}`);
    if (situacao === 'em-dia') qb.andWhere(`z.prazo_fatal >= ${HOJE}`);

    if (f.processoId)
      qb.andWhere('z.processo_id = :pid', { pid: f.processoId });
    if (f.de) qb.andWhere('z.prazo_fatal >= :de', { de: f.de });
    if (f.ate) qb.andWhere('z.prazo_fatal <= :ate', { ate: f.ate });
    if (f.uf) qb.andWhere('p.uf = :uf', { uf: f.uf });
    if (f.executorId) qb.andWhere('z.executor_id = :ex', { ex: f.executorId });
    if (f.compromissoId)
      qb.andWhere('z.compromisso_id = :co', { co: f.compromissoId });
    const busca = f.busca?.trim();
    if (busca)
      qb.andWhere(
        new Brackets((w) =>
          w
            .where('p.pasta ILIKE :b')
            .orWhere('p.numero ILIKE :b')
            .orWhere('cli.nome ILIKE :b')
            .orWhere('adv.nome ILIKE :b')
            .orWhere('c.descricao ILIKE :b')
            .orWhere('z.detalhamento ILIKE :b'),
        ),
        { b: like(busca) },
      );

    const total = await qb.clone().getCount();
    const colunas: Record<NonNullable<ListarPrazosDto['ordem']>, string> = {
      prazoFatal: 'z.prazo_fatal',
      prazoDesejado: 'z.prazo_desejado',
      pasta: 'p.pasta',
      executor: 'u.nome',
      compromisso: 'c.descricao',
      id: 'z.id',
    };
    const ordem = f.ordem ?? 'prazoFatal';
    const direcao = f.direcao === 'desc' ? 'DESC' : 'ASC';
    const data = await qb
      .select(this.campos())
      .orderBy(colunas[ordem], direcao, 'NULLS LAST')
      .addOrderBy('z.horario_fatal', 'ASC', 'NULLS LAST')
      .addOrderBy('z.id', 'ASC')
      .offset((page - 1) * limit)
      .limit(limit)
      .getRawMany<LinhaPrazo>();
    return {
      data,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  /** Prazos de um período para a Agenda (abertos e cumpridos), no máximo 2.000. */
  async agenda(de: string, ate: string) {
    if (de > ate) throw new BadRequestException('Período inválido.');
    return this.consulta()
      .select(this.campos())
      .andWhere('z.prazo_fatal BETWEEN :de AND :ate', { de, ate })
      .orderBy('z.prazo_fatal')
      .addOrderBy('z.horario_fatal', 'ASC', 'NULLS LAST')
      .limit(2000)
      .getRawMany<LinhaPrazo>();
  }

  async buscar(id: number) {
    const [linha] = await this.consulta()
      .select(this.campos())
      .andWhere('z.id = :id', { id })
      .getRawMany<LinhaPrazo>();
    if (!linha) throw new NotFoundException('Prazo não encontrado');
    return linha;
  }

  // ─── Gravação ───────────────────────────────────────────────────────────────

  async criar(dto: PrazoDto, user: JwtPayload) {
    const { avisar, ...dados } = stripProtectedFields(dto);
    await this.processos.resumo(dto.processoId);
    const completo = await this.completar(dados);
    const salvo = await this.repo.save(
      this.repo.create({
        ...completo,
        processoId: dto.processoId,
        createdBy: user.sub,
      }),
    );
    if (salvo.publicacaoId)
      await this.repo.manager.query(
        `INSERT INTO jur_publicacao_ocorrencias (publicacao_id, ocorrencia, observacao, usuario_id)
         VALUES ($1, 'Prazo lançado', $2, $3)`,
        [
          salvo.publicacaoId,
          `Prazo fatal ${dataBr(salvo.prazoFatal)}`,
          user.sub,
        ],
      );
    const aviso = avisar
      ? await this.avisar(salvo.id, avisar, user)
      : undefined;
    return { ...(await this.buscar(salvo.id)), aviso };
  }

  async atualizar(id: number, dto: UpdatePrazoDto, user: JwtPayload) {
    const { avisar, ...dados } = stripProtectedFields(dto);
    const atual = await this.repo.findOne({ where: { id } });
    if (!atual) throw new NotFoundException('Prazo não encontrado');
    const completo = await this.completar({ ...atual, ...dados });
    await this.repo.update(
      { id },
      {
        dataInicial: completo.dataInicial ?? null,
        dias: completo.dias ?? null,
        prazoFatal: completo.prazoFatal,
        horarioFatal: completo.horarioFatal ?? null,
        prazoDesejado: completo.prazoDesejado ?? null,
        horarioDesejado: completo.horarioDesejado ?? null,
        executorId: completo.executorId ?? null,
        compromissoId: completo.compromissoId ?? null,
        cor: completo.cor ?? null,
        detalhamento: completo.detalhamento ?? null,
        publicacaoId: completo.publicacaoId ?? null,
      },
    );
    const aviso = avisar ? await this.avisar(id, avisar, user) : undefined;
    return { ...(await this.buscar(id)), aviso };
  }

  /**
   * Confere as datas e as referências. Sem prazo fatal, calcula pela data inicial e
   * os dias úteis.
   */
  private async completar<T extends Omit<PrazoDto, 'processoId' | 'avisar'>>(
    d: T,
  ): Promise<T & { prazoFatal: string }> {
    let prazoFatal = d.prazoFatal ?? null;
    if (!prazoFatal && d.dataInicial && d.dias !== null && d.dias !== undefined)
      prazoFatal = (await this.calcular(d.dataInicial, d.dias)).prazoFatal;
    if (!prazoFatal)
      throw new BadRequestException(
        'Informe o prazo fatal, ou a data inicial e os dias.',
      );
    if (d.dataInicial && prazoFatal < d.dataInicial)
      throw new BadRequestException(
        'O prazo fatal não pode ser antes da data inicial.',
      );
    if (d.prazoDesejado && d.prazoDesejado > prazoFatal)
      throw new BadRequestException(
        'O prazo desejado não pode ser depois do prazo fatal.',
      );
    const m = this.repo.manager;
    if (d.executorId) {
      const r = await consultar(
        m,
        `SELECT 1 FROM users WHERE id = $1 AND deleted_at IS NULL`,
        [d.executorId],
      );
      if (!r.length) throw new BadRequestException('Executor inválido.');
    }
    if (d.publicacaoId) {
      const r = await consultar(
        m,
        `SELECT 1 FROM jur_publicacoes WHERE id = $1 AND deleted_at IS NULL`,
        [d.publicacaoId],
      );
      if (!r.length) throw new BadRequestException('Publicação inválida.');
    }
    if (d.compromissoId) {
      const r = await consultar(
        m,
        `SELECT 1 FROM tabelas_itens WHERE id = $1 AND tipo = 'compromissos-prazos' AND deleted_at IS NULL`,
        [d.compromissoId],
      );
      if (!r.length) throw new BadRequestException('Compromisso inválido.');
    }
    return { ...d, prazoFatal };
  }

  async cumprimento(id: number, dto: CumprimentoDto) {
    const atual = await this.repo.findOne({ where: { id } });
    if (!atual) throw new NotFoundException('Prazo não encontrado');
    if (dto.cumprido) {
      const [{ hoje }] = await consultar<{ hoje: string }>(
        this.repo.manager,
        `SELECT to_char(${HOJE}, 'YYYY-MM-DD') AS hoje`,
      );
      const data = dto.data ?? hoje;
      if (data > hoje)
        throw new BadRequestException(
          'A data do cumprimento não pode ser no futuro.',
        );
      await this.repo.update(
        { id },
        { cumpridoEm: data, cumprimentoObs: dto.observacao ?? null },
      );
    } else {
      await this.repo.update(
        { id },
        { cumpridoEm: null, cumprimentoObs: null },
      );
    }
    return this.buscar(id);
  }

  async remover(id: number): Promise<void> {
    await this.buscar(id);
    await this.repo.softDelete({ id });
  }

  /** Envia o prazo por e-mail (também usado pelo botão da lista). */
  async avisar(id: number, quem: AvisoPrazoDto, user: JwtPayload) {
    const z = await this.buscar(id);
    const titulo = `Prazo ${dataBr(z.prazoFatal)} — processo ${z.pasta ?? z.numero ?? z.processoId}`;
    const html = montarEmail(titulo, [
      ['Pasta', z.pasta],
      ['Processo', z.numero],
      ['Cliente', z.cliente],
      ['Parte contrária', z.adverso],
      ['Compromisso', z.compromisso],
      [
        'Prazo fatal',
        `${dataBr(z.prazoFatal)}${z.horarioFatal ? ` às ${z.horarioFatal}` : ''}`,
      ],
      ['Prazo desejado', dataBr(z.prazoDesejado)],
      ['Executor', z.executor],
      ['Detalhamento', z.detalhamento],
    ]);
    return this.avisos.avisar(
      z.processoId,
      {
        advogados: quem.advogados,
        gestor: quem.gestor,
        executorId: quem.executor ? z.executorId : null,
        email: quem.email,
      },
      titulo,
      html,
      user,
    );
  }
}
