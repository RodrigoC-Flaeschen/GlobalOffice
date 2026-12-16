/*
 * PublicacoesService — publicações dos Diários: Gestor (filas Recentes, Analisadas,
 * Conferidas, Baixadas e Com prazo), Consulta com totalização diária, etapas de trabalho
 * (uma a uma ou em bloco), vínculo com o processo, histórico de ocorrências e
 * encaminhamento por e-mail.
 *
 * As exceções de órgãos e varas escondem as publicações que não interessam ao escritório.
 * Cada cliente tem o próprio banco: as consultas não filtram por cliente.
 */
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, In, Repository, SelectQueryBuilder } from 'typeorm';
import { stripProtectedFields } from 'src/common/tenant';
import { JwtPayload } from 'src/modules/auth/interfaces/jwt-payload.interface';
import { AvisosJuridicoService, montarEmail } from '../avisos.service';
import { consultar } from '../consultar';
import { ProcessosService } from '../processos/processos.service';
import { TarefasVinculadasService } from '../participantes/tarefas-vinculadas.service';
import {
  OcorrenciaPublicacaoEntity,
  PublicacaoEntity,
  StatusPublicacao,
} from './diarios.entity';
import { mudarStatus, numeroCnj, ROTULO_STATUS } from './regras';
import {
  EncaminharDto,
  FiltroPublicacoesDto,
  ListarPublicacoesDto,
  PublicacaoDto,
} from './dto/diarios.dto';

const like = (s: string) => `%${s.trim().replace(/[\\%_]/g, '\\$&')}%`;
const dataBr = (iso: string | null) =>
  iso ? iso.slice(0, 10).split('-').reverse().join('/') : '';
const TEM_PRAZO = `EXISTS (SELECT 1 FROM jur_prazos z WHERE z.publicacao_id = p.id AND z.deleted_at IS NULL)`;

/** Linha das listas do Gestor e da Consulta. */
export interface LinhaPublicacao {
  id: number;
  dataPublicacao: string;
  dataDivulgacao: string | null;
  diario: string | null;
  orgao: string | null;
  vara: string | null;
  advogado: string | null;
  numeroProcesso: string | null;
  processoId: number | null;
  pasta: string | null;
  numero: string | null;
  cliente: string | null;
  adverso: string | null;
  status: StatusPublicacao;
  lida: boolean;
  origem: string;
  comPrazo: boolean;
  trecho: string;
}

/** Publicação aberta na janela: a linha mais o texto e os dados do diário. */
export interface DetalhePublicacao extends LinhaPublicacao {
  conteudo: string;
  cabecalho: string | null;
  edicao: string | null;
  paginaInicial: string | null;
  paginaFinal: string | null;
  cidade: string | null;
  uf: string | null;
  oab: string | null;
  palavraChave: string | null;
}

@Injectable()
export class PublicacoesService {
  constructor(
    @InjectRepository(PublicacaoEntity)
    private readonly repo: Repository<PublicacaoEntity>,
    @InjectRepository(OcorrenciaPublicacaoEntity)
    private readonly ocorrencias: Repository<OcorrenciaPublicacaoEntity>,
    private readonly processos: ProcessosService,
    private readonly avisos: AvisosJuridicoService,
    private readonly tarefas: TarefasVinculadasService,
  ) {}

  // ─── Listas ─────────────────────────────────────────────────────────────────

  /** Publicações com os filtros da tela, já sem as exceções de órgãos e varas. */
  private consulta(f: FiltroPublicacoesDto) {
    const qb = this.repo
      .createQueryBuilder('p')
      .leftJoin(
        'jur_processos',
        'pr',
        'pr.id = p.processo_id AND pr.deleted_at IS NULL',
      )
      .leftJoin(
        'jur_processo_partes',
        'pc',
        "pc.processo_id = pr.id AND pc.polo = 'cliente' AND pc.principal",
      )
      .leftJoin('pessoas', 'cli', 'cli.id = pc.pessoa_id')
      .leftJoin(
        'jur_processo_partes',
        'pa',
        "pa.processo_id = pr.id AND pa.polo = 'contraria' AND pa.principal",
      )
      .leftJoin('pessoas', 'adv', 'adv.id = pa.pessoa_id')
      .where(
        `NOT EXISTS (SELECT 1 FROM jur_diarios_listas l WHERE l.deleted_at IS NULL AND (
           (l.tipo = 'excecao-orgao' AND lower(l.texto) = lower(p.orgao)) OR
           (l.tipo = 'excecao-vara' AND lower(l.texto) = lower(p.vara)
              AND (l.advogado IS NULL OR lower(l.advogado) = lower(p.advogado)))))`,
      );
    if (f.de) qb.andWhere('p.data_publicacao >= :de', { de: f.de });
    if (f.ate) qb.andWhere('p.data_publicacao <= :ate', { ate: f.ate });
    const contem = (
      coluna: string,
      valor: string | undefined,
      nome: string,
    ) => {
      if (valor?.trim())
        qb.andWhere(`${coluna} ILIKE :${nome}`, { [nome]: like(valor) });
    };
    contem('p.orgao', f.orgao, 'orgao');
    contem('p.vara', f.vara, 'vara');
    contem('p.advogado', f.advogado, 'advogado');
    contem('p.diario', f.diario, 'diario');
    contem('p.conteudo', f.destaque, 'destaque');
    if (f.processoId)
      qb.andWhere('p.processo_id = :pid', { pid: f.processoId });
    if (f.clienteId)
      qb.andWhere(
        `EXISTS (SELECT 1 FROM jur_processo_partes x WHERE x.processo_id = p.processo_id
           AND x.polo = 'cliente' AND x.pessoa_id = :cli)`,
        { cli: f.clienteId },
      );
    if (f.busca?.trim())
      qb.andWhere(
        new Brackets((w) =>
          w
            .where('p.conteudo ILIKE :b')
            .orWhere('p.numero_processo ILIKE :b')
            .orWhere('pr.pasta ILIKE :b')
            .orWhere('cli.nome ILIKE :b')
            .orWhere('adv.nome ILIKE :b'),
        ),
        { b: like(f.busca) },
      );
    return qb;
  }

  private filtrarFila(qb: SelectQueryBuilder<PublicacaoEntity>, fila?: string) {
    const porStatus: Record<string, StatusPublicacao> = {
      recentes: 'recente',
      analisadas: 'analisada',
      conferidas: 'conferida',
      baixadas: 'baixada',
    };
    if (fila && porStatus[fila])
      qb.andWhere('p.status = :st', { st: porStatus[fila] });
    if (fila === 'com-prazo') qb.andWhere(TEM_PRAZO);
    return qb;
  }

  private campos() {
    return [
      'p.id AS id',
      `to_char(p.data_publicacao, 'YYYY-MM-DD') AS "dataPublicacao"`,
      `to_char(p.data_divulgacao, 'YYYY-MM-DD') AS "dataDivulgacao"`,
      'p.diario AS diario',
      'p.orgao AS orgao',
      'p.vara AS vara',
      'p.advogado AS advogado',
      'p.numero_processo AS "numeroProcesso"',
      'pr.id AS "processoId"',
      'pr.pasta AS pasta',
      'pr.numero AS numero',
      'cli.nome AS cliente',
      'adv.nome AS adverso',
      'p.status AS status',
      'p.lida AS lida',
      'p.origem AS origem',
      `${TEM_PRAZO} AS "comPrazo"`,
      `left(regexp_replace(p.conteudo, '\\s+', ' ', 'g'), 300) AS trecho`,
    ];
  }

  async listar(f: ListarPublicacoesDto) {
    const { page = 1, limit = 20 } = f;
    const qb = this.filtrarFila(this.consulta(f), f.fila);
    const total = await qb.clone().getCount();
    const colunas: Record<
      NonNullable<ListarPublicacoesDto['ordem']>,
      string
    > = {
      dataPublicacao: 'p.data_publicacao',
      diario: 'p.diario',
      orgao: 'p.orgao',
      vara: 'p.vara',
      advogado: 'p.advogado',
      processo: 'pr.pasta',
      id: 'p.id',
    };
    const ordem = f.ordem ?? 'dataPublicacao';
    // Sem escolha, as mais novas primeiro.
    const direcao = f.direcao
      ? f.direcao === 'desc'
        ? 'DESC'
        : 'ASC'
      : f.ordem
        ? 'ASC'
        : 'DESC';
    const data = await qb
      .select(this.campos())
      .orderBy(colunas[ordem], direcao, 'NULLS LAST')
      .addOrderBy('p.id', 'DESC')
      .offset((page - 1) * limit)
      .limit(limit)
      .getRawMany<LinhaPublicacao>();
    return {
      data,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  /** Quantas publicações há em cada fila do Gestor, com os mesmos filtros. */
  async filas(f: FiltroPublicacoesDto) {
    const [r] = await this.consulta(f)
      .select([
        `count(*) FILTER (WHERE p.status = 'recente')::int AS recentes`,
        `count(*) FILTER (WHERE p.status = 'analisada')::int AS analisadas`,
        `count(*) FILTER (WHERE p.status = 'conferida')::int AS conferidas`,
        `count(*) FILTER (WHERE p.status = 'baixada')::int AS baixadas`,
        `count(*) FILTER (WHERE ${TEM_PRAZO})::int AS "comPrazo"`,
        `count(*)::int AS todas`,
      ])
      .getRawMany<Record<string, number>>();
    return r;
  }

  /** Totalização diária: quantas publicações por dia e por diário. */
  async totais(f: FiltroPublicacoesDto) {
    return this.consulta(f)
      .select([
        `to_char(p.data_publicacao, 'YYYY-MM-DD') AS data`,
        `COALESCE(p.diario, '(sem diário)') AS diario`,
        'count(*)::int AS total',
      ])
      .groupBy('p.data_publicacao')
      .addGroupBy('p.diario')
      .orderBy('p.data_publicacao', 'DESC')
      .addOrderBy('diario')
      .limit(1000)
      .getRawMany<{ data: string; diario: string; total: number }>();
  }

  /** Diários, órgãos, varas e advogados que já apareceram (para as listas da tela). */
  async opcoes() {
    const m = this.repo.manager;
    const distintos = (coluna: string) =>
      consultar<{ v: string }>(
        m,
        `SELECT DISTINCT ${coluna} AS v FROM jur_publicacoes
          WHERE deleted_at IS NULL AND ${coluna} IS NOT NULL AND ${coluna} <> ''
          ORDER BY 1 LIMIT 500`,
      ).then((r) => r.map((x) => x.v));
    const [diarios, orgaos, varas, advogados] = await Promise.all([
      distintos('diario'),
      distintos('orgao'),
      distintos('vara'),
      distintos('advogado'),
    ]);
    return { diarios, orgaos, varas, advogados };
  }

  /** Publicação completa: texto, processo e histórico de ocorrências. */
  async buscar(id: number) {
    const [linha] = await this.consulta({})
      .select([
        ...this.campos(),
        'p.conteudo AS conteudo',
        'p.cabecalho AS cabecalho',
        'p.edicao AS edicao',
        'p.pagina_inicial AS "paginaInicial"',
        'p.pagina_final AS "paginaFinal"',
        'p.cidade AS cidade',
        'p.uf AS uf',
        'p.oab AS oab',
        'p.palavra_chave AS "palavraChave"',
      ])
      .andWhere('p.id = :id', { id })
      .getRawMany<DetalhePublicacao>();
    if (!linha) throw new NotFoundException('Publicação não encontrada');
    const ocorrencias = await consultar<{
      id: number;
      ocorrencia: string;
      observacao: string | null;
      usuario: string | null;
      data: string;
    }>(
      this.repo.manager,
      `SELECT o.id, o.ocorrencia, o.observacao, u.nome AS usuario,
              to_char(o.created_at AT TIME ZONE 'America/Sao_Paulo', 'YYYY-MM-DD"T"HH24:MI') AS data
         FROM jur_publicacao_ocorrencias o LEFT JOIN users u ON u.id = o.usuario_id
        WHERE o.publicacao_id = $1 ORDER BY o.created_at DESC, o.id DESC`,
      [id],
    );
    return { ...linha, ocorrencias };
  }

  private async existe(id: number) {
    const p = await this.repo.findOne({ where: { id } });
    if (!p) throw new NotFoundException('Publicação não encontrada');
    return p;
  }

  private registrar(
    publicacaoId: number,
    ocorrencia: string,
    user: JwtPayload,
    observacao: string | null = null,
  ) {
    return this.ocorrencias.insert({
      publicacaoId,
      ocorrencia,
      observacao,
      usuarioId: user.sub,
    });
  }

  // ─── Gravação ───────────────────────────────────────────────────────────────

  /**
   * Inclui uma publicação. Sem processo informado, procura o processo cadastrado pelo
   * número que saiu na publicação.
   */
  async criar(dto: PublicacaoDto, user: JwtPayload) {
    const dados = stripProtectedFields(dto);
    if (
      dados.codigo &&
      (await this.repo.exists({ where: { codigo: dados.codigo } }))
    )
      throw new ConflictException('Esta publicação já foi incluída.');
    let processoId = dados.processoId ?? null;
    if (processoId) await this.processos.resumo(processoId);
    else processoId = await this.acharProcesso(dados.numeroProcesso);
    if (dados.advogadoId) {
      const r = await consultar(
        this.repo.manager,
        `SELECT 1 FROM advogados WHERE id = $1`,
        [dados.advogadoId],
      );
      if (!r.length) throw new BadRequestException('Advogado inválido.');
    }
    const salva = await this.repo.save(
      this.repo.create({
        ...dados,
        processoId,
        origem: 'manual',
        createdBy: user.sub,
      } as Partial<PublicacaoEntity>),
    );
    await this.registrar(salva.id, 'Incluída manualmente', user);
    // Tarefas vinculadas (menu Diários): o texto da publicação pode disparar fluxos.
    const disparados = await this.tarefas.disparar(
      'publicacao',
      dto.conteudo,
      {
        processoId,
        descricao: `publicação de ${dataBr(dto.dataPublicacao)}`,
      },
      user,
    );
    for (const d of disparados)
      await this.registrar(
        salva.id,
        'Tarefas criadas pelo fluxo',
        user,
        `${d.fluxo ?? 'Fluxo'}: ${d.tarefas} ${d.tarefas === 1 ? 'tarefa' : 'tarefas'}`,
      );
    return this.buscar(salva.id);
  }

  private async acharProcesso(numero: string | null | undefined) {
    const cnj = numeroCnj(numero);
    if (!cnj) return null;
    const [p] = await consultar<{ id: number }>(
      this.repo.manager,
      `SELECT id FROM jur_processos
        WHERE deleted_at IS NULL AND regexp_replace(numero, '[^0-9A-Za-z]', '', 'g') = $1`,
      [cnj],
    );
    return p?.id ?? null;
  }

  async status(id: number, alvo: StatusPublicacao, user: JwtPayload) {
    const atual = await this.existe(id);
    if (atual.status !== alvo) {
      await this.repo.update(
        { id },
        mudarStatus(atual, alvo, user.sub, new Date()),
      );
      await this.registrar(id, ROTULO_STATUS[alvo], user);
    }
    return this.buscar(id);
  }

  /** Marcação em bloco: leva várias publicações para a mesma etapa. */
  async statusEmBloco(ids: number[], alvo: StatusPublicacao, user: JwtPayload) {
    const lista = await this.repo.find({
      where: { id: In([...new Set(ids)]) },
    });
    const agora = new Date();
    const mudar = lista.filter((p) => p.status !== alvo);
    await this.repo.manager.transaction(async (m) => {
      for (const p of mudar)
        await m
          .getRepository(PublicacaoEntity)
          .update({ id: p.id }, mudarStatus(p, alvo, user.sub, agora));
      if (mudar.length)
        await m.getRepository(OcorrenciaPublicacaoEntity).insert(
          mudar.map((p) => ({
            publicacaoId: p.id,
            ocorrencia: `${ROTULO_STATUS[alvo]} (em bloco)`,
            usuarioId: user.sub,
          })),
        );
    });
    return {
      alteradas: mudar.length,
      naoEncontradas: ids.length - lista.length,
    };
  }

  async lida(id: number, lida: boolean, user: JwtPayload) {
    const atual = await this.existe(id);
    if (atual.lida !== lida) {
      await this.repo.update({ id }, { lida });
      await this.registrar(
        id,
        lida ? 'Marcada como lida' : 'Marcada como não lida',
        user,
      );
    }
    return this.buscar(id);
  }

  /** Liga a publicação a um processo cadastrado (ou desfaz o vínculo). */
  async vincular(id: number, processoId: number | null, user: JwtPayload) {
    await this.existe(id);
    const p = processoId ? await this.processos.resumo(processoId) : null;
    await this.repo.update({ id }, { processoId });
    await this.registrar(
      id,
      p
        ? `Vinculada ao processo ${p.pasta ?? p.numero ?? p.id}`
        : 'Vínculo com o processo desfeito',
      user,
    );
    return this.buscar(id);
  }

  /** Só publicação incluída à mão pode ser excluída (a dos robôs volta na captura). */
  async remover(id: number) {
    const p = await this.existe(id);
    if (p.origem !== 'manual')
      throw new BadRequestException(
        'Só publicações incluídas à mão podem ser excluídas. Use as exceções para esconder as que não interessam.',
      );
    await this.repo.softDelete({ id });
  }

  /** Encaminha a publicação por e-mail. */
  async encaminhar(id: number, dto: EncaminharDto, user: JwtPayload) {
    const p = await this.buscar(id);
    const titulo = `Publicação de ${dataBr(p.dataPublicacao)}${p.pasta ? ` — processo ${p.pasta}` : ''}`;
    const html = montarEmail(titulo, [
      ['Mensagem', dto.mensagem],
      ['Diário', p.diario],
      ['Órgão', p.orgao],
      ['Vara', p.vara],
      ['Processo', p.numero ?? p.numeroProcesso],
      ['Cliente', p.cliente],
      ['Parte contrária', p.adverso],
      ['Advogado', p.advogado],
      ['Publicação', p.conteudo],
    ]);
    const r = await this.avisos.avisar(
      p.processoId,
      {
        advogados: dto.advogados,
        gestor: dto.gestor,
        usuarios: dto.usuarios,
        email: dto.email,
      },
      titulo,
      html,
      user,
    );
    if (r.enviadoPara.length)
      await this.registrar(
        id,
        'Encaminhada por e-mail',
        user,
        r.enviadoPara.join(', '),
      );
    return r;
  }
}
