/*
 * AudienciasService — audiências do processo: lista com filtros (consulta), registro com
 * testemunhas, prazo lançado na data da audiência, confirmação (quem realizou e
 * relatório), aviso por e-mail e as audiências que aparecem na Agenda.
 * Cada cliente tem o próprio banco: as consultas não filtram por cliente.
 */
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, EntityManager, Repository } from 'typeorm';
import { stripProtectedFields } from 'src/common/tenant';
import { JwtPayload } from 'src/modules/auth/interfaces/jwt-payload.interface';
import { AvisosJuridicoService, montarEmail } from '../avisos.service';
import { consultar } from '../consultar';
import { ProcessosService } from '../processos/processos.service';
import { PrazoEntity } from '../prazos/prazo.entity';
import { AudienciaEntity, TestemunhaEntity } from './audiencia.entity';
import { conferirDatas, limparTestemunhas } from './regras';
import {
  AudienciaDto,
  AvisoAudienciaDto,
  ListarAudienciasDto,
  UpdateAudienciaDto,
} from './dto/audiencia.dto';

const like = (s: string) => `%${s.replace(/[\\%_]/g, '\\$&')}%`;
const dataBr = (iso: string | null) =>
  iso ? iso.slice(0, 10).split('-').reverse().join('/') : '';
/** "Hoje" no horário de Brasília, calculado pelo banco. */
const HOJE = `(now() AT TIME ZONE 'America/Sao_Paulo')::date`;

/** Linha da lista de audiências (e da audiência aberta na janela). */
export interface LinhaAudiencia {
  id: number;
  processoId: number;
  pasta: string | null;
  numero: string | null;
  cliente: string | null;
  adverso: string | null;
  data: string;
  horario: string;
  dataAr: string | null;
  horarioAr: string | null;
  tipoId: number;
  tipo: string | null;
  advogadoId: number | null;
  advogado: string | null;
  operadorId: string | null;
  operador: string | null;
  prepostoId: number | null;
  preposto: string | null;
  prazoId: number | null;
  cor: string | null;
  providencias: string | null;
  realizadaPorId: string | null;
  realizadaPor: string | null;
  relatorio: string | null;
}

type Campos = Omit<
  AudienciaDto,
  'processoId' | 'avisar' | 'testemunhas' | 'lancarPrazo'
>;

@Injectable()
export class AudienciasService {
  constructor(
    @InjectRepository(AudienciaEntity)
    private readonly repo: Repository<AudienciaEntity>,
    private readonly processos: ProcessosService,
    private readonly avisos: AvisosJuridicoService,
  ) {}

  // ─── Lista ──────────────────────────────────────────────────────────────────

  private consulta() {
    return this.repo
      .createQueryBuilder('a')
      .innerJoin('a.processo', 'p')
      .leftJoin('tabelas_itens', 't', 't.id = a.tipo_id')
      .leftJoin('advogados', 'ad', 'ad.id = a.advogado_id')
      .leftJoin('users', 'op', 'op.id = a.operador_id')
      .leftJoin('users', 'rp', 'rp.id = a.realizada_por')
      .leftJoin('jur_prepostos', 'pr', 'pr.id = a.preposto_id')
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
      'a.id AS id',
      'a.processo_id AS "processoId"',
      'p.pasta AS pasta',
      'p.numero AS numero',
      'cli.nome AS cliente',
      'adv.nome AS adverso',
      `to_char(a.data, 'YYYY-MM-DD') AS data`,
      `to_char(a.horario, 'HH24:MI') AS horario`,
      `to_char(a.data_ar, 'YYYY-MM-DD') AS "dataAr"`,
      `to_char(a.horario_ar, 'HH24:MI') AS "horarioAr"`,
      'a.tipo_id AS "tipoId"',
      't.descricao AS tipo',
      'a.advogado_id AS "advogadoId"',
      'ad.nome AS advogado',
      'a.operador_id AS "operadorId"',
      'op.nome AS operador',
      'a.preposto_id AS "prepostoId"',
      'pr.nome AS preposto',
      'a.prazo_id AS "prazoId"',
      'a.cor AS cor',
      'a.providencias AS providencias',
      'a.realizada_por AS "realizadaPorId"',
      'rp.nome AS "realizadaPor"',
      'a.relatorio AS relatorio',
    ];
  }

  async listar(f: ListarAudienciasDto) {
    const { page = 1, limit = 20 } = f;
    const qb = this.consulta();
    if (f.situacao === 'a-realizar') qb.andWhere('a.realizada_por IS NULL');
    if (f.situacao === 'realizadas') qb.andWhere('a.realizada_por IS NOT NULL');
    if (f.processoId)
      qb.andWhere('a.processo_id = :pid', { pid: f.processoId });
    if (f.de) qb.andWhere('a.data >= :de', { de: f.de });
    if (f.ate) qb.andWhere('a.data <= :ate', { ate: f.ate });
    if (f.arDe) qb.andWhere('a.data_ar >= :arDe', { arDe: f.arDe });
    if (f.arAte) qb.andWhere('a.data_ar <= :arAte', { arAte: f.arAte });
    if (f.advogadoId) qb.andWhere('a.advogado_id = :ad', { ad: f.advogadoId });
    if (f.prepostoId) qb.andWhere('a.preposto_id = :pr', { pr: f.prepostoId });
    if (f.tipoId) qb.andWhere('a.tipo_id = :ti', { ti: f.tipoId });
    if (f.realizadaPorId)
      qb.andWhere('a.realizada_por = :rp', { rp: f.realizadaPorId });
    const busca = f.busca?.trim();
    if (busca)
      qb.andWhere(
        new Brackets((w) =>
          w
            .where('p.pasta ILIKE :b')
            .orWhere('p.numero ILIKE :b')
            .orWhere('cli.nome ILIKE :b')
            .orWhere('adv.nome ILIKE :b')
            .orWhere('a.providencias ILIKE :b')
            .orWhere('a.relatorio ILIKE :b'),
        ),
        { b: like(busca) },
      );

    const total = await qb.clone().getCount();
    const colunas: Record<NonNullable<ListarAudienciasDto['ordem']>, string> = {
      data: 'a.data',
      dataAr: 'a.data_ar',
      pasta: 'p.pasta',
      advogado: 'ad.nome',
      tipo: 't.descricao',
      preposto: 'pr.nome',
      id: 'a.id',
    };
    const ordem = f.ordem ?? 'data';
    const direcao = f.direcao === 'desc' ? 'DESC' : 'ASC';
    const data = await qb
      .select(this.campos())
      .orderBy(colunas[ordem], direcao, 'NULLS LAST')
      .addOrderBy('a.horario', direcao)
      .addOrderBy('a.id', 'ASC')
      .offset((page - 1) * limit)
      .limit(limit)
      .getRawMany<LinhaAudiencia>();
    return {
      data,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  /** Audiências de um período para a Agenda, no máximo 2.000. */
  async agenda(de: string, ate: string) {
    if (de > ate) throw new BadRequestException('Período inválido.');
    return this.consulta()
      .select(this.campos())
      .andWhere('a.data BETWEEN :de AND :ate', { de, ate })
      .orderBy('a.data')
      .addOrderBy('a.horario')
      .limit(2000)
      .getRawMany<LinhaAudiencia>();
  }

  private async linha(id: number) {
    const [linha] = await this.consulta()
      .select(this.campos())
      .andWhere('a.id = :id', { id })
      .getRawMany<LinhaAudiencia>();
    if (!linha) throw new NotFoundException('Audiência não encontrada');
    return linha;
  }

  /** Audiência com as testemunhas (janela de alteração e detalhe da consulta). */
  async buscar(id: number) {
    const linha = await this.linha(id);
    const testemunhas = await this.repo.manager
      .getRepository(TestemunhaEntity)
      .find({
        where: { audienciaId: id },
        select: { id: true, nome: true, email: true, telefone: true },
        order: { id: 'ASC' },
      });
    return { ...linha, testemunhas };
  }

  // ─── Gravação ───────────────────────────────────────────────────────────────

  async criar(dto: AudienciaDto, user: JwtPayload) {
    const { avisar, testemunhas, lancarPrazo, ...resto } =
      stripProtectedFields(dto);
    // Data, horário e tipo já foram exigidos pelo DTO.
    const dados = resto as Campos;
    await this.processos.resumo(dto.processoId);
    await this.conferir(dados);
    const id = await this.repo.manager.transaction(async (m) => {
      const salva = await m.getRepository(AudienciaEntity).save(
        m.getRepository(AudienciaEntity).create({
          ...this.colunas(dados),
          processoId: dto.processoId,
          createdBy: user.sub,
        }),
      );
      await this.gravarTestemunhas(m, salva.id, testemunhas ?? []);
      if (lancarPrazo) await this.acertarPrazo(m, salva, true, user);
      return salva.id;
    });
    const aviso = avisar ? await this.avisar(id, avisar, user) : undefined;
    return { ...(await this.buscar(id)), aviso };
  }

  async atualizar(id: number, dto: UpdateAudienciaDto, user: JwtPayload) {
    const { avisar, testemunhas, lancarPrazo, ...dados } =
      stripProtectedFields(dto);
    const atual = await this.repo.findOne({ where: { id } });
    if (!atual) throw new NotFoundException('Audiência não encontrada');
    const completo = { ...atual, ...dados };
    await this.conferir(completo);
    await this.repo.manager.transaction(async (m) => {
      await m
        .getRepository(AudienciaEntity)
        .update({ id }, this.colunas(completo));
      if (testemunhas) await this.gravarTestemunhas(m, id, testemunhas);
      await this.acertarPrazo(m, { ...completo, id }, lancarPrazo, user);
    });
    const aviso = avisar ? await this.avisar(id, avisar, user) : undefined;
    return { ...(await this.buscar(id)), aviso };
  }

  private colunas(d: Campos) {
    return {
      data: d.data,
      horario: d.horario,
      dataAr: d.dataAr ?? null,
      horarioAr: d.horarioAr ?? null,
      tipoId: d.tipoId,
      advogadoId: d.advogadoId ?? null,
      operadorId: d.operadorId ?? null,
      prepostoId: d.prepostoId ?? null,
      cor: d.cor ?? null,
      providencias: d.providencias ?? null,
      realizadaPorId: d.realizadaPorId ?? null,
      relatorio: d.relatorio ?? null,
    };
  }

  /** Datas, tipo, advogado, preposto e usuários precisam existir no cliente. */
  private async conferir(d: Campos) {
    const m = this.repo.manager;
    const [{ hoje }] = await consultar<{ hoje: string }>(
      m,
      `SELECT to_char(${HOJE}, 'YYYY-MM-DD') AS hoje`,
    );
    const erro = conferirDatas(d, hoje);
    if (erro) throw new BadRequestException(erro);
    const existe = async (sql: string, valor: unknown, msg: string) => {
      if (valor === null || valor === undefined) return;
      if (!(await consultar(m, sql, [valor])).length)
        throw new BadRequestException(msg);
    };
    await existe(
      `SELECT 1 FROM tabelas_itens WHERE id = $1 AND tipo = 'tipos-audiencia' AND deleted_at IS NULL`,
      d.tipoId,
      'Tipo de audiência inválido.',
    );
    await existe(
      `SELECT 1 FROM advogados WHERE id = $1`,
      d.advogadoId,
      'Advogado designado inválido.',
    );
    await existe(
      `SELECT 1 FROM jur_prepostos WHERE id = $1 AND deleted_at IS NULL`,
      d.prepostoId,
      'Preposto inválido.',
    );
    const usuario = `SELECT 1 FROM users WHERE id = $1 AND deleted_at IS NULL`;
    await existe(usuario, d.operadorId, 'Operador designado inválido.');
    await existe(usuario, d.realizadaPorId, 'Usuário que realizou inválido.');
  }

  /** Troca a lista inteira de testemunhas pela que veio da tela. */
  private async gravarTestemunhas(
    m: EntityManager,
    audienciaId: number,
    lista: { nome: string; email?: string | null; telefone?: string | null }[],
  ) {
    const repo = m.getRepository(TestemunhaEntity);
    await repo.delete({ audienciaId });
    const limpas = limparTestemunhas(lista);
    if (limpas.length)
      await repo.insert(
        limpas.map((t) => ({
          audienciaId,
          nome: t.nome,
          email: t.email ?? null,
          telefone: t.telefone ?? null,
        })),
      );
  }

  /**
   * Prazo lançado na data da audiência (aparece em Prazos e na Agenda):
   * - lancar true: cria, se ainda não houver;
   * - lancar false: retira o prazo lançado;
   * - havendo prazo, acompanha data, horário, executor (operador), cor e fica cumprido
   *   quando a audiência é confirmada.
   */
  private async acertarPrazo(
    m: EntityManager,
    a:
      | AudienciaEntity
      | (Campos & { id: number; processoId: number; prazoId: number | null }),
    lancar: boolean | undefined,
    user: JwtPayload,
  ) {
    const prazos = m.getRepository(PrazoEntity);
    const prazoId = a.prazoId ?? null;
    if (lancar === false) {
      if (prazoId) {
        await m
          .getRepository(AudienciaEntity)
          .update({ id: a.id }, { prazoId: null });
        await prazos.softDelete({ id: prazoId });
      }
      return;
    }
    if (!prazoId && !lancar) return;
    const [tipo] = await consultar<{ descricao: string }>(
      m,
      `SELECT descricao FROM tabelas_itens WHERE id = $1`,
      [a.tipoId],
    );
    const campos = {
      prazoFatal: a.data,
      horarioFatal: a.horario,
      executorId: a.operadorId ?? null,
      cor: a.cor ?? null,
      detalhamento: `Audiência${tipo ? `: ${tipo.descricao}` : ''}`,
      cumpridoEm: a.realizadaPorId ? a.data : null,
    };
    if (prazoId && (await prazos.exists({ where: { id: prazoId } }))) {
      await prazos.update({ id: prazoId }, campos);
      return;
    }
    // O prazo foi excluído na tela de Prazos: só lança outro se pedirem.
    if (!lancar) {
      await m
        .getRepository(AudienciaEntity)
        .update({ id: a.id }, { prazoId: null });
      return;
    }
    const novo = await prazos.save(
      prazos.create({
        ...campos,
        processoId: a.processoId,
        createdBy: user.sub,
      }),
    );
    await m
      .getRepository(AudienciaEntity)
      .update({ id: a.id }, { prazoId: novo.id });
  }

  /** Exclui a audiência e o prazo que ela lançou. */
  async remover(id: number): Promise<void> {
    const atual = await this.repo.findOne({ where: { id } });
    if (!atual) throw new NotFoundException('Audiência não encontrada');
    await this.repo.manager.transaction(async (m) => {
      if (atual.prazoId)
        await m.getRepository(PrazoEntity).softDelete({ id: atual.prazoId });
      await m.getRepository(AudienciaEntity).softDelete({ id });
    });
  }

  /** Envia a audiência por e-mail (também usado pelo botão da lista). */
  async avisar(id: number, quem: AvisoAudienciaDto, user: JwtPayload) {
    const a = await this.buscar(id);
    const quando = `${dataBr(a.data)} às ${a.horario}`;
    const titulo = `Audiência ${quando} — processo ${a.pasta ?? a.numero ?? a.processoId}`;
    const html = montarEmail(titulo, [
      ['Pasta', a.pasta],
      ['Processo', a.numero],
      ['Cliente', a.cliente],
      ['Parte contrária', a.adverso],
      ['Tipo', a.tipo],
      ['Data e horário', quando],
      [
        'AR',
        a.dataAr
          ? `${dataBr(a.dataAr)}${a.horarioAr ? ` às ${a.horarioAr}` : ''}`
          : null,
      ],
      ['Advogado designado', a.advogado],
      ['Operador designado', a.operador],
      ['Preposto', a.preposto],
      ['Testemunhas', a.testemunhas.map((t) => t.nome).join(', ')],
      ['Providências', a.providencias],
    ]);
    return this.avisos.avisar(
      a.processoId,
      {
        advogados: quem.advogados,
        gestor: quem.gestor,
        advogadoId: quem.advogadoDesignado ? a.advogadoId : null,
        cliente: quem.cliente,
        email: quem.email,
      },
      titulo,
      html,
      user,
    );
  }
}
