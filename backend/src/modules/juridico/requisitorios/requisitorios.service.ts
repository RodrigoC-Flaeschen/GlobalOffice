/*
 * RequisitoriosService — RPV / precatórios: cadastro, mudança de situação (com
 * histórico), baixa (valor levantado), baixa em lote, aviso por e-mail ao executor
 * e o documento vinculado. Os robôs (feitos por outra equipe) também gravam aqui,
 * pela mesma API, marcando a fonte do evento.
 * Cada cliente tem o próprio banco: as consultas não filtram por cliente.
 */
import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { existsSync, unlinkSync } from 'fs';
import { Repository } from 'typeorm';
import { stripProtectedFields } from 'src/common/tenant';
import { resolveUploadedPath } from 'src/common/upload/uploads';
import { JwtPayload } from 'src/modules/auth/interfaces/jwt-payload.interface';
import { AvisosJuridicoService, montarEmail } from '../avisos.service';
import { consultar } from '../consultar';
import { conferirExistem, hojeEmBrasilia } from '../financeiro/conferir';
import {
  EventoRequisitorioEntity,
  RequisitorioEntity,
} from './requisitorio.entity';
import {
  GRUPOS,
  GrupoRequisitorio,
  NOMES_SITUACAO,
  NOMES_TIPO,
  SituacaoRequisitorio,
  TipoRequisitorio,
  sqlDoGrupo,
} from './regras';
import {
  BaixaDto,
  BaixaEmLoteDto,
  ListarRequisitoriosDto,
  RequisitorioDto,
  TotaisRequisitoriosDto,
  UpdateRequisitorioDto,
} from './dto/requisitorio.dto';

export const PASTA_REQUISITORIOS = 'requisitorios';

const like = (s: string) => `%${s.replace(/[\\%_]/g, '\\$&')}%`;
const dataBr = (iso: string | null) =>
  iso ? iso.split('-').reverse().join('/') : null;
const dinheiro = (v: number | null) =>
  v === null
    ? null
    : v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export interface LinhaRequisitorio {
  id: number;
  processoId: number;
  pasta: string | null;
  numero: string | null;
  clienteId: number | null;
  cliente: string | null;
  tipo: TipoRequisitorio;
  situacao: SituacaoRequisitorio;
  dataSituacao: string;
  dataExpedicao: string | null;
  numeroRequisicao: string | null;
  valor: number | null;
  indicio: boolean;
  tribunal: string | null;
  executorId: string | null;
  executor: string | null;
  dataBaixa: string | null;
  valorLevantado: number | null;
  alvaraPublicacaoId: number | null;
  temDocumento: boolean;
  dataUltimoEmail: string | null;
}

@Injectable()
export class RequisitoriosService {
  private readonly logger = new Logger(RequisitoriosService.name);

  constructor(
    @InjectRepository(RequisitorioEntity)
    private readonly repo: Repository<RequisitorioEntity>,
    @InjectRepository(EventoRequisitorioEntity)
    private readonly eventosRepo: Repository<EventoRequisitorioEntity>,
    private readonly avisos: AvisosJuridicoService,
  ) {}

  private get m() {
    return this.repo.manager;
  }

  // ─── Lista e contadores ─────────────────────────────────────────────────────

  private readonly select = `
    SELECT r.id, r.processo_id AS "processoId", p.pasta, p.numero,
           r.cliente_id AS "clienteId", c.nome AS cliente,
           r.tipo, r.situacao,
           to_char(r.data_situacao, 'YYYY-MM-DD') AS "dataSituacao",
           to_char(r.data_expedicao, 'YYYY-MM-DD') AS "dataExpedicao",
           r.numero_requisicao AS "numeroRequisicao", r.valor::float AS valor, r.indicio,
           COALESCE(NULLIF(f.sigla, ''), NULLIF(f.orgao, ''), f.descricao) AS tribunal,
           r.executor_id AS "executorId", u.nome AS executor,
           to_char(r.data_baixa, 'YYYY-MM-DD') AS "dataBaixa",
           r.valor_levantado::float AS "valorLevantado",
           r.alvara_publicacao_id AS "alvaraPublicacaoId",
           (r.documento_path IS NOT NULL) AS "temDocumento",
           r.data_ultimo_email AS "dataUltimoEmail"
      FROM jur_requisitorios r
      JOIN jur_processos p ON p.id = r.processo_id AND p.deleted_at IS NULL
      LEFT JOIN pessoas c ON c.id = r.cliente_id
      LEFT JOIN jur_foros f ON f.id = p.foro_id
      LEFT JOIN users u ON u.id = r.executor_id
     WHERE r.deleted_at IS NULL`;

  /** Filtros comuns da lista e dos contadores. */
  private filtros(f: TotaisRequisitoriosDto) {
    const where: string[] = [];
    const params: unknown[] = [];
    const filtro = (sql: string, valor: unknown) => {
      if (valor === undefined || valor === null || valor === '') return;
      params.push(valor);
      where.push(sql.replace('?', `$${params.length}`));
    };
    filtro('r.tipo = ?', f.tipo);
    filtro('r.situacao = ?', f.situacao);
    filtro('r.data_situacao >= ?', f.desde);
    filtro('r.data_situacao <= ?', f.ate);
    filtro('r.processo_id = ?', f.processoId);
    filtro('r.executor_id = ?', f.executorId);
    const busca = f.busca?.trim();
    if (busca) {
      params.push(like(busca));
      const n = `$${params.length}`;
      where.push(
        `(p.pasta ILIKE ${n} OR p.numero ILIKE ${n} OR c.nome ILIKE ${n} OR r.numero_requisicao ILIKE ${n})`,
      );
    }
    /** Condição de um contador; a data de hoje só entra como parâmetro se for usada. */
    let hoje = '';
    const grupo = (g: GrupoRequisitorio) => {
      if (g === 'sem-noticias' && !hoje) {
        params.push(hojeEmBrasilia());
        hoje = `$${params.length}`;
      }
      return sqlDoGrupo(g, hoje);
    };
    return { where, params, grupo };
  }

  async listar(f: ListarRequisitoriosDto) {
    const { page = 1, limit = 20 } = f;
    const { where, params, grupo } = this.filtros(f);
    where.push(grupo(f.grupo ?? 'todos'));
    const base = `${this.select}${where.map((w) => ` AND ${w}`).join('')}`;
    const colunas: Record<
      NonNullable<ListarRequisitoriosDto['ordem']>,
      string
    > = {
      pasta: 'p.pasta',
      cliente: 'c.nome',
      tipo: 'r.tipo',
      situacao: 'r.situacao',
      dataSituacao: 'r.data_situacao',
      valor: 'r.valor',
      executor: 'u.nome',
      id: 'r.id',
    };
    const ordem = colunas[f.ordem ?? 'dataSituacao'];
    const direcao = f.direcao === 'asc' ? 'ASC' : 'DESC';
    const [{ total }] = await consultar<{ total: number }>(
      this.m,
      `SELECT count(*)::int AS total FROM (${base}) t`,
      params,
    );
    const data = await consultar<LinhaRequisitorio>(
      this.m,
      `${base} ORDER BY ${ordem} ${direcao} NULLS LAST, r.id DESC
       LIMIT ${limit} OFFSET ${(page - 1) * limit}`,
      params,
    );
    return {
      data,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  /** Quantos requisitórios em cada contador do topo da tela. */
  async totais(f: TotaisRequisitoriosDto) {
    const { where, params, grupo } = this.filtros(f);
    const contagens = GRUPOS.map(
      (g) => `count(*) FILTER (WHERE ${grupo(g)})::int AS "${g}"`,
    ).join(', ');
    const [linha] = await consultar<Record<string, number>>(
      this.m,
      `SELECT ${contagens}
         FROM jur_requisitorios r
         JOIN jur_processos p ON p.id = r.processo_id AND p.deleted_at IS NULL
         LEFT JOIN pessoas c ON c.id = r.cliente_id
        WHERE r.deleted_at IS NULL${where.map((w) => ` AND ${w}`).join('')}`,
      params,
    );
    return linha;
  }

  // ─── Requisitório aberto ────────────────────────────────────────────────────

  private async carregar(id: number): Promise<RequisitorioEntity> {
    const r = await this.repo.findOne({ where: { id } });
    if (!r) throw new NotFoundException('Requisitório não encontrado');
    return r;
  }

  async buscar(id: number) {
    const r = await this.carregar(id);
    const [linha] = await consultar<LinhaRequisitorio>(
      this.m,
      `${this.select} AND r.id = $1`,
      [id],
    );
    if (!linha) throw new NotFoundException('Requisitório não encontrado');
    const eventos = await consultar<{
      id: number;
      data: string;
      evento: string;
      descricao: string | null;
      fonte: string;
      publicacaoId: number | null;
      usuario: string | null;
    }>(
      this.m,
      `SELECT e.id, to_char(e.data, 'YYYY-MM-DD') AS data, e.evento, e.descricao, e.fonte,
              e.publicacao_id AS "publicacaoId", u.nome AS usuario
         FROM jur_requisitorios_eventos e LEFT JOIN users u ON u.id = e.created_by
        WHERE e.requisitorio_id = $1 ORDER BY e.id DESC`,
      [id],
    );
    const [baixaPor] = r.baixaPor
      ? await consultar<{ nome: string }>(
          this.m,
          'SELECT nome FROM users WHERE id = $1',
          [r.baixaPor],
        )
      : [];
    return {
      ...linha,
      observacao: r.observacao,
      observacaoBaixa: r.observacaoBaixa,
      baixaPor: baixaPor?.nome ?? null,
      documentoNome: r.documentoNome,
      eventos,
    };
  }

  async criar(dto: RequisitorioDto, user: JwtPayload) {
    const d = stripProtectedFields(dto) as RequisitorioDto;
    await this.conferir(d);
    const [processo] = await consultar<{ clienteId: number | null }>(
      this.m,
      `SELECT (SELECT x.pessoa_id FROM jur_processo_partes x
                WHERE x.processo_id = p.id AND x.polo = 'cliente' AND x.principal) AS "clienteId"
         FROM jur_processos p WHERE p.id = $1 AND p.deleted_at IS NULL`,
      [d.processoId],
    );
    if (!processo) throw new BadRequestException('Processo não encontrado.');
    const situacao = d.situacao ?? 'expedicao-determinada';
    const dataSituacao = d.dataSituacao || hojeEmBrasilia();
    const r = await this.repo.save(
      this.repo.create({
        processoId: d.processoId,
        clienteId: d.clienteId ?? processo.clienteId,
        tipo: d.tipo,
        situacao,
        dataSituacao,
        dataExpedicao: d.dataExpedicao ?? null,
        numeroRequisicao: d.numeroRequisicao ?? null,
        valor: d.valor ?? null,
        indicio: d.indicio ?? false,
        executorId: d.executorId ?? null,
        observacao: d.observacao ?? null,
        createdBy: user.sub,
      }),
    );
    await this.evento(
      r.id,
      dataSituacao,
      situacao,
      'Requisitório registrado',
      user,
    );
    return this.buscar(r.id);
  }

  async atualizar(id: number, dto: UpdateRequisitorioDto, user: JwtPayload) {
    const atual = await this.carregar(id);
    const d = stripProtectedFields(dto) as UpdateRequisitorioDto;
    await this.conferir(d);
    const mudou = d.situacao !== undefined && d.situacao !== atual.situacao;
    // Nova situação sem data: vale a partir de hoje.
    const dataSituacao =
      d.dataSituacao || (mudou ? hojeEmBrasilia() : atual.dataSituacao);
    const campos: Partial<RequisitorioEntity> = { dataSituacao };
    for (const k of [
      'tipo',
      'situacao',
      'dataExpedicao',
      'clienteId',
      'numeroRequisicao',
      'valor',
      'executorId',
      'observacao',
      'indicio',
    ] as const)
      if (d[k] !== undefined) (campos as Record<string, unknown>)[k] = d[k];
    await this.repo.update({ id }, campos);
    if (mudou)
      await this.evento(
        id,
        dataSituacao,
        d.situacao!,
        `${NOMES_SITUACAO[atual.situacao]} → ${NOMES_SITUACAO[d.situacao!]}`,
        user,
      );
    return this.buscar(id);
  }

  async remover(id: number): Promise<void> {
    const r = await this.carregar(id);
    this.apagarArquivo(r.documentoPath);
    await this.repo.softDelete({ id });
  }

  private async conferir(d: Partial<RequisitorioDto>) {
    await conferirExistem(this.m, [
      [
        'SELECT 1 FROM pessoas WHERE id = $1 AND deleted_at IS NULL',
        d.clienteId,
        'Cliente não encontrado.',
      ],
      [
        'SELECT 1 FROM users WHERE id = $1 AND is_active',
        d.executorId,
        'Executor não encontrado.',
      ],
    ]);
  }

  private evento(
    requisitorioId: number,
    data: string,
    evento: string,
    descricao: string,
    user: JwtPayload,
  ) {
    return this.eventosRepo.insert({
      requisitorioId,
      data,
      evento,
      descricao,
      fonte: 'manual',
      createdBy: user.sub,
    });
  }

  // ─── Baixa (valor levantado) ────────────────────────────────────────────────

  async baixar(id: number, dto: BaixaDto, user: JwtPayload) {
    const r = await this.carregar(id);
    if (r.dataBaixa)
      throw new ConflictException('Este requisitório já foi baixado.');
    await this.repo.update(
      { id },
      {
        dataBaixa: dto.data,
        valorLevantado: dto.valorLevantado ?? null,
        observacaoBaixa: dto.observacao ?? null,
        baixaPor: user.sub,
      },
    );
    const valor = dinheiro(dto.valorLevantado ?? null);
    await this.evento(
      id,
      dto.data,
      'baixa',
      `Baixa${valor ? `: ${valor} levantado` : ''}${dto.observacao ? ` (${dto.observacao})` : ''}`,
      user,
    );
    return this.buscar(id);
  }

  async desfazerBaixa(id: number, user: JwtPayload) {
    const r = await this.carregar(id);
    if (!r.dataBaixa)
      throw new ConflictException('Este requisitório não está baixado.');
    await this.repo.update(
      { id },
      {
        dataBaixa: null,
        valorLevantado: null,
        observacaoBaixa: null,
        baixaPor: null,
      },
    );
    await this.evento(
      id,
      hojeEmBrasilia(),
      'baixa-desfeita',
      'Baixa desfeita',
      user,
    );
    return this.buscar(id);
  }

  /** "Baixar marcados": dá baixa em vários de uma vez (pula os já baixados). */
  async baixarEmLote(dto: BaixaEmLoteDto, user: JwtPayload) {
    const baixados = await consultar<{ id: number }>(
      this.m,
      // Dentro de um WITH para o TypeORM devolver só as linhas (UPDATE puro vem com a contagem).
      `WITH b AS (
         UPDATE jur_requisitorios
            SET data_baixa = $2, observacao_baixa = $3, baixa_por = $4, updated_at = now()
          WHERE id = ANY($1::int[]) AND data_baixa IS NULL AND deleted_at IS NULL
          RETURNING id)
       SELECT id FROM b`,
      [dto.ids, dto.data, dto.observacao ?? null, user.sub],
    );
    if (baixados.length)
      await this.eventosRepo.insert(
        baixados.map(({ id }) => ({
          requisitorioId: id,
          data: dto.data,
          evento: 'baixa',
          descricao: `Baixa em lote${dto.observacao ? ` (${dto.observacao})` : ''}`,
          fonte: 'manual',
          createdBy: user.sub,
        })),
      );
    return { baixados: baixados.length };
  }

  // ─── E-mail ao executor ─────────────────────────────────────────────────────

  async avisarExecutor(id: number, user: JwtPayload) {
    const r = await this.buscar(id);
    if (!r.executorId)
      throw new BadRequestException(
        'Escolha o executor do requisitório antes de enviar o e-mail.',
      );
    const ref = r.pasta || r.numero || `#${r.processoId}`;
    const html = montarEmail(`${NOMES_TIPO[r.tipo]} do processo ${ref}`, [
      ['Processo', [r.pasta, r.numero].filter(Boolean).join(' · ')],
      ['Cliente', r.cliente],
      ['Tipo', NOMES_TIPO[r.tipo]],
      [
        'Situação',
        `${NOMES_SITUACAO[r.situacao]} desde ${dataBr(r.dataSituacao)}`,
      ],
      ['Tribunal', r.tribunal],
      ['Nº da requisição', r.numeroRequisicao],
      ['Valor', dinheiro(r.valor)],
      ['Observação', r.observacao],
    ]);
    const resultado = await this.avisos.avisar(
      r.processoId,
      { executorId: r.executorId },
      `Requisitório ${NOMES_TIPO[r.tipo]} - processo ${ref}`,
      html,
      user,
    );
    if (resultado.enviadoPara.length) {
      await this.repo.update({ id }, { dataUltimoEmail: new Date() });
      await this.evento(
        id,
        hojeEmBrasilia(),
        'email',
        `E-mail enviado ao executor (${r.executor})`,
        user,
      );
    } else if (!resultado.erro)
      throw new BadRequestException('O executor não tem e-mail cadastrado.');
    return resultado;
  }

  // ─── Documento vinculado ────────────────────────────────────────────────────

  private apagarArquivo(path: string | null) {
    if (!path) return;
    try {
      const full = resolveUploadedPath(PASTA_REQUISITORIOS, path);
      if (existsSync(full)) unlinkSync(full);
    } catch (e) {
      this.logger.warn(
        `Documento do requisitório não apagado: ${(e as Error).message}`,
      );
    }
  }

  async anexarDocumento(id: number, file: Express.Multer.File) {
    const r = await this.carregar(id);
    this.apagarArquivo(r.documentoPath);
    await this.repo.update(
      { id },
      {
        documentoNome: file.originalname,
        documentoPath: file.path,
        documentoMime: file.mimetype,
        documentoSize: file.size,
      },
    );
    return this.buscar(id);
  }

  async documento(id: number) {
    const r = await this.carregar(id);
    if (!r.documentoPath)
      throw new NotFoundException('Este requisitório não tem documento.');
    return {
      path: resolveUploadedPath(PASTA_REQUISITORIOS, r.documentoPath),
      mime: r.documentoMime,
      nome: r.documentoNome,
    };
  }

  async removerDocumento(id: number): Promise<void> {
    const r = await this.carregar(id);
    this.apagarArquivo(r.documentoPath);
    await this.repo.update(
      { id },
      {
        documentoNome: null,
        documentoPath: null,
        documentoMime: null,
        documentoSize: null,
      },
    );
  }
}
