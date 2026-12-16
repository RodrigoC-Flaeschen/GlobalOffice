/*
 * Cadastro de devedores (Jurídico › Cobranças/Execuções, recurso cobrancas): o devedor de
 * um credor, as parcelas da dívida, o ajuizamento (liga ou cria o processo) e os acordos
 * feitos com ele. Cada cliente tem o próprio banco: as consultas não filtram por cliente.
 */
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { stripProtectedFields } from 'src/common/tenant';
import { JwtPayload } from 'src/modules/auth/interfaces/jwt-payload.interface';
import { consultar } from '../consultar';
import { conferirExistem, itemDaTabela } from '../financeiro/conferir';
import { ProcessosService } from '../processos/processos.service';
import { DevedorEntity, DividaEntity } from './devedor.entity';
import { competenciaDo, lancamentosDaPlanilha, totalDaDivida } from './regras';
import {
  AjuizamentoDto,
  DevedorDto,
  DividaDto,
  ListarDevedoresDto,
  UpdateDevedorDto,
} from './dto/devedores.dto';

const like = (s: string) => `%${s.replace(/[\\%_]/g, '\\$&')}%`;
const HOJE = `to_char((now() AT TIME ZONE 'America/Sao_Paulo')::date, 'YYYY-MM-DD')`;

export interface LinhaDevedor {
  id: number;
  pessoaId: number;
  nome: string;
  cpf: string | null;
  matricula: string | null;
  credorId: number | null;
  credor: string | null;
  uf: string | null;
  grupoId: number | null;
  grupo: string | null;
  dividaOriginal: number;
  parcelas: number;
  processoId: number | null;
  pasta: string | null;
  numero: string | null;
  dataAjuizamento: string | null;
  acordos: number;
}

@Injectable()
export class DevedoresService {
  constructor(
    @InjectRepository(DevedorEntity)
    private readonly repo: Repository<DevedorEntity>,
    @InjectRepository(DividaEntity)
    private readonly dividas: Repository<DividaEntity>,
    private readonly processos: ProcessosService,
  ) {}

  private get m() {
    return this.repo.manager;
  }

  // ─── Lista ──────────────────────────────────────────────────────────────────

  private readonly select = `
    SELECT d.id, d.pessoa_id AS "pessoaId", pe.nome, pe.cpf_cnpj AS cpf, d.matricula,
           d.credor_id AS "credorId", cr.nome AS credor, d.uf,
           d.grupo_id AS "grupoId", g.descricao AS grupo,
           coalesce(dv.total, 0)::float AS "dividaOriginal",
           coalesce(dv.qtd, 0)::int AS parcelas,
           d.processo_id AS "processoId", p.pasta, p.numero,
           to_char(d.data_ajuizamento, 'YYYY-MM-DD') AS "dataAjuizamento",
           (SELECT count(*)::int FROM jur_acordos a
             WHERE a.devedor_id = d.pessoa_id AND a.deleted_at IS NULL) AS acordos
      FROM jur_devedores d
      JOIN pessoas pe ON pe.id = d.pessoa_id
      LEFT JOIN pessoas cr ON cr.id = d.credor_id
      LEFT JOIN tabelas_itens g ON g.id = d.grupo_id
      LEFT JOIN jur_processos p ON p.id = d.processo_id AND p.deleted_at IS NULL
      LEFT JOIN LATERAL (
        SELECT sum(x.valor) AS total, count(*) AS qtd, min(x.vencimento) AS primeiro
          FROM jur_devedor_dividas x WHERE x.devedor_id = d.id
      ) dv ON true
     WHERE d.deleted_at IS NULL`;

  async listar(f: ListarDevedoresDto) {
    const { page = 1, limit = 20 } = f;
    const where: string[] = [];
    const params: unknown[] = [];
    const filtro = (sql: string, valor: unknown) => {
      if (valor === undefined || valor === null || valor === '') return;
      params.push(valor);
      where.push(sql.replaceAll('?', `$${params.length}`));
    };
    filtro('d.credor_id = ?', f.credorId);
    filtro('d.grupo_id = ?', f.grupoId);
    filtro('d.uf = ?', f.uf?.toUpperCase());
    filtro(
      'd.matricula ILIKE ?',
      f.matricula?.trim() && like(f.matricula.trim()),
    );
    const cpf = f.cpf?.replace(/\D/g, '');
    filtro(
      `regexp_replace(coalesce(pe.cpf_cnpj, ''), '\\D', '', 'g') LIKE ?`,
      cpf && `${cpf}%`,
    );
    filtro('coalesce(dv.total, 0) <= ?', f.valorAte);
    filtro('dv.primeiro <= ?', f.vencimentoAte);
    if (f.ajuizamento === 'sim') where.push('d.processo_id IS NOT NULL');
    if (f.ajuizamento === 'nao') where.push('d.processo_id IS NULL');
    filtro(
      '(pe.nome ILIKE ? OR d.matricula ILIKE ? OR cr.nome ILIKE ? OR p.pasta ILIKE ? OR p.numero ILIKE ?)',
      f.busca?.trim() && like(f.busca.trim()),
    );
    const base = `${this.select}${where.map((w) => ` AND ${w}`).join('')}`;
    const colunas: Record<NonNullable<ListarDevedoresDto['ordem']>, string> = {
      nome: 'pe.nome',
      cpf: 'pe.cpf_cnpj',
      matricula: 'd.matricula',
      divida: 'coalesce(dv.total, 0)',
      ajuizamento: 'd.data_ajuizamento',
      id: 'd.id',
    };
    const ordem = colunas[f.ordem ?? 'nome'];
    const direcao = f.direcao === 'desc' ? 'DESC' : 'ASC';
    const [{ total }] = await consultar<{ total: number }>(
      this.m,
      `SELECT count(*)::int AS total FROM (${base}) t`,
      params,
    );
    const data = await consultar<LinhaDevedor>(
      this.m,
      `${base} ORDER BY ${ordem} ${direcao} NULLS LAST, d.id
       LIMIT ${limit} OFFSET ${(page - 1) * limit}`,
      params,
    );
    return {
      data,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  // ─── Um devedor ─────────────────────────────────────────────────────────────

  private async carregar(id: number) {
    const d = await this.repo.findOne({ where: { id } });
    if (!d) throw new NotFoundException('Devedor não encontrado');
    return d;
  }

  async buscar(id: number) {
    const d = await this.carregar(id);
    const [linha] = await consultar<LinhaDevedor>(
      this.m,
      `${this.select} AND d.id = $1`,
      [id],
    );
    const [dividas, acordos] = await Promise.all([
      this.listaDividas(id),
      consultar<{
        id: number;
        dataRegistro: string;
        valorInicial: number | null;
        situacao: string | null;
        processoId: number | null;
        pasta: string | null;
        numero: string | null;
      }>(
        this.m,
        `SELECT a.id, to_char(a.data_registro, 'YYYY-MM-DD') AS "dataRegistro",
                a.valor_inicial::float AS "valorInicial", s.descricao AS situacao,
                a.processo_id AS "processoId", p.pasta, p.numero
           FROM jur_acordos a
           LEFT JOIN jur_processos p ON p.id = a.processo_id
           LEFT JOIN tabelas_itens s ON s.id = a.situacao_id
          WHERE a.devedor_id = $1 AND a.deleted_at IS NULL
          ORDER BY a.data_registro DESC, a.id DESC`,
        [d.pessoaId],
      ),
    ]);
    return { ...linha, observacoes: d.observacoes, dividas, acordos };
  }

  private listaDividas(devedorId: number) {
    return consultar<{
      id: number;
      competencia: string | null;
      vencimento: string;
      valor: number;
      observacao: string | null;
    }>(
      this.m,
      `SELECT id, competencia, to_char(vencimento, 'YYYY-MM-DD') AS vencimento,
              valor::float AS valor, observacao
         FROM jur_devedor_dividas WHERE devedor_id = $1 ORDER BY vencimento, id`,
      [devedorId],
    );
  }

  // ─── Gravação ───────────────────────────────────────────────────────────────

  private async conferir(d: Partial<DevedorDto>) {
    await conferirExistem(this.m, [
      [
        'SELECT 1 FROM pessoas WHERE id = $1 AND deleted_at IS NULL',
        d.pessoaId,
        'Devedor não encontrado no cadastro de pessoas.',
      ],
      [
        'SELECT 1 FROM pessoas WHERE id = $1 AND deleted_at IS NULL',
        d.credorId,
        'Credor não encontrado.',
      ],
      [itemDaTabela('grupos-clientes'), d.grupoId, 'Grupo inválido.'],
    ]);
    if (d.pessoaId && d.credorId && d.pessoaId === d.credorId)
      throw new BadRequestException('O devedor não pode ser o próprio credor.');
  }

  private colunas(d: Partial<DevedorDto>) {
    return {
      pessoaId: d.pessoaId,
      credorId: d.credorId ?? null,
      matricula: d.matricula?.trim() || null,
      uf: d.uf ? d.uf.toUpperCase() : null,
      grupoId: d.grupoId ?? null,
      observacoes: d.observacoes ?? null,
    };
  }

  /** O mesmo devedor só uma vez para cada credor (índice único no banco). */
  private repetido(err: unknown): never {
    if ((err as { code?: string })?.code === '23505')
      throw new ConflictException(
        'Este devedor já está cadastrado para este credor.',
      );
    throw err;
  }

  async criar(dto: DevedorDto, user: JwtPayload) {
    const dados = stripProtectedFields(dto) as DevedorDto;
    await this.conferir(dados);
    try {
      const r = await this.repo.insert({
        ...this.colunas(dados),
        createdBy: user.sub,
      });
      return this.buscar(r.identifiers[0].id as number);
    } catch (err) {
      this.repetido(err);
    }
  }

  async atualizar(id: number, dto: UpdateDevedorDto) {
    const atual = await this.carregar(id);
    const completo = {
      ...atual,
      ...(stripProtectedFields(dto) as UpdateDevedorDto),
    };
    await this.conferir(completo);
    try {
      await this.repo.update({ id }, this.colunas(completo));
    } catch (err) {
      this.repetido(err);
    }
    return this.buscar(id);
  }

  async remover(id: number): Promise<void> {
    await this.carregar(id);
    await this.repo.softDelete({ id });
  }

  // ─── Parcelas da dívida ─────────────────────────────────────────────────────

  private dividaColunas(d: DividaDto) {
    return {
      competencia: d.competencia ?? competenciaDo(d.vencimento),
      vencimento: d.vencimento,
      valor: d.valor,
      observacao: d.observacao ?? null,
    };
  }

  async incluirDivida(id: number, dto: DividaDto) {
    await this.carregar(id);
    await this.dividas.insert({ devedorId: id, ...this.dividaColunas(dto) });
    return this.listaDividas(id);
  }

  private async divida(id: number, dividaId: number) {
    const d = await this.dividas.findOne({
      where: { id: dividaId, devedorId: id },
    });
    if (!d) throw new NotFoundException('Parcela da dívida não encontrada');
    return d;
  }

  async atualizarDivida(id: number, dividaId: number, dto: DividaDto) {
    await this.carregar(id);
    await this.divida(id, dividaId);
    await this.dividas.update({ id: dividaId }, this.dividaColunas(dto));
    return this.listaDividas(id);
  }

  async removerDivida(id: number, dividaId: number) {
    await this.carregar(id);
    await this.divida(id, dividaId);
    await this.dividas.delete({ id: dividaId });
    return this.listaDividas(id);
  }

  // ─── Ajuizamento ────────────────────────────────────────────────────────────

  /**
   * Registra o ajuizamento: liga um processo já cadastrado ou cria o processo com o
   * credor como cliente e o devedor como parte contrária.
   */
  async ajuizar(id: number, dto: AjuizamentoDto) {
    const d = await this.carregar(id);
    if (d.processoId)
      throw new ConflictException(
        'Este devedor já tem processo. Desfaça o ajuizamento para trocar.',
      );
    let processoId = dto.processoId ?? null;
    let dataAjuizamento = dto.dataAjuizamento ?? null;
    if (processoId) {
      const [p] = await consultar<{ dataAjuizamento: string | null }>(
        this.m,
        `SELECT to_char(data_ajuizamento, 'YYYY-MM-DD') AS "dataAjuizamento"
           FROM jur_processos WHERE id = $1 AND deleted_at IS NULL`,
        [processoId],
      );
      if (!p) throw new NotFoundException('Processo não encontrado');
      dataAjuizamento = dataAjuizamento ?? p.dataAjuizamento;
    } else {
      if (!dto.numero && !dto.foroId)
        throw new BadRequestException(
          'Informe o número do processo ou o foro.',
        );
      const [{ hoje }] = await consultar<{ hoje: string }>(
        this.m,
        `SELECT ${HOJE} AS hoje`,
      );
      dataAjuizamento = dataAjuizamento ?? hoje;
      const total = totalDaDivida(await this.listaDividas(id));
      const processo = await this.processos.criar({
        numero: dto.numero ?? null,
        tipo: 'judicial',
        pastaAutomatica: true,
        foroId: dto.foroId ?? null,
        acaoId: dto.acaoId ?? null,
        uf: dto.uf ? dto.uf.toUpperCase() : d.uf,
        grupoId: dto.grupoId ?? d.grupoId,
        valorCausa: dto.valorCausa ?? (total || null),
        dataValorCausa: dataAjuizamento,
        dataAjuizamento,
        objeto: dto.objeto ?? null,
      });
      processoId = processo.id;
      if (d.credorId)
        await this.processos.adicionarParte(processoId, {
          polo: 'cliente',
          pessoaId: d.credorId,
          principal: true,
        });
      await this.processos.adicionarParte(processoId, {
        polo: 'contraria',
        pessoaId: d.pessoaId,
        principal: true,
      });
      if (dto.advogadoId)
        await this.processos.adicionarAdvogado(processoId, {
          advogadoId: dto.advogadoId,
          classificacao: 'titular',
        });
    }
    await this.repo.update({ id }, { processoId, dataAjuizamento });
    return this.buscar(id);
  }

  /** Desfaz o vínculo com o processo (o processo continua cadastrado). */
  async desfazerAjuizamento(id: number) {
    await this.carregar(id);
    await this.repo.update({ id }, { processoId: null, dataAjuizamento: null });
    return this.buscar(id);
  }

  // ─── Planilha de cálculo ────────────────────────────────────────────────────

  /** Dados para abrir a Atualização monetária com as parcelas da dívida. */
  async planilha(id: number) {
    const d = await this.buscar(id);
    if (!d.dividas.length)
      throw new BadRequestException('Este devedor não tem parcelas da dívida.');
    return {
      devedor: d.nome,
      clienteId: d.credorId,
      cliente: d.credor,
      processoId: d.processoId,
      lancamentos: lancamentosDaPlanilha(d.dividas),
    };
  }
}
