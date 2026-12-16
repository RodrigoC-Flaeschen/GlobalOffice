/*
 * AcordosService — acordos do processo, ou extrajudiciais só com o devedor (sem processo): registro, homologação (com a
 * sentença anexada), andamentos e as condições de pagamento.
 *
 * As parcelas ficam no Financeiro: o acordo gera uma receita com as parcelas pelo
 * FinanceiroService, mesmo para cliente sem o módulo Financeiro (só para registro).
 * Os boletos só são gerados se a forma de pagamento for boleto e o cliente tiver o
 * Financeiro contratado. Mudou a
 * entrada ou o parcelamento, a receita é refeita; com alguma parcela paga, não muda.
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
import { tenantIdOf } from 'src/common/tenant/tenant-scope';
import { TenantModulesService } from 'src/modules/tenant-modules/tenant-modules.service';
import { resolveUploadedPath } from 'src/common/upload/uploads';
import { JwtPayload } from 'src/modules/auth/interfaces/jwt-payload.interface';
import { FinanceiroService } from 'src/modules/financeiro/financeiro.service';
import { consultar } from '../consultar';
import { ProcessosService } from '../processos/processos.service';
import {
  AcordoEntity,
  AndamentoAcordoEntity,
} from './financeiro-processo.entity';
import { conferirExistem, hojeEmBrasilia, itemDaTabela } from './conferir';
import {
  mesmasParcelas,
  parcelasDoAcordo,
  situacaoParcelamento,
  totalDasParcelas,
} from './regras';
import {
  AcordoDto,
  AndamentoAcordoDto,
  ListarAcordosDto,
  PagamentoParcelaDto,
  UpdateAcordoDto,
} from './dto/financeiro-processo.dto';

export const PASTA_SENTENCAS = 'acordos';

const like = (s: string) => `%${s.replace(/[\\%_]/g, '\\$&')}%`;
const dataBr = (iso: string) => iso.split('-').reverse().join('/');

type Campos = Omit<AcordoDto, 'processoId'>;

export interface LinhaAcordo {
  id: number;
  processoId: number | null;
  pasta: string | null;
  numero: string | null;
  cliente: string | null;
  devedorId: number | null;
  devedor: string | null;
  dataRegistro: string;
  valorInicial: number | null;
  valorLimite: number | null;
  faseId: number | null;
  fase: string | null;
  situacaoId: number | null;
  situacao: string | null;
  dataHomologacao: string | null;
  valorHomologado: number | null;
  parcelamento: string;
  temSentenca: boolean;
}

/** Parcela do acordo como a tela mostra (vem de fin_receitas_parcelas). */
export interface ParcelaAcordo {
  id: number;
  numero: number;
  vencimento: string;
  valor: number;
  dataRecebimento: string | null;
  valorRecebido: number | null;
  paga: boolean;
  atrasada: boolean;
}

/** Situação do parcelamento calculada no banco (mesma regra de situacaoParcelamento). */
const SQL_PARCELAMENTO = `
  (SELECT CASE
            WHEN count(*) = 0 THEN 'Sem parcelas'
            WHEN count(*) FILTER (WHERE x.status <> 'quitado') = 0 THEN 'Quitado'
            WHEN count(*) FILTER (WHERE x.status <> 'quitado'
                 AND x.vencimento < (now() AT TIME ZONE 'America/Sao_Paulo')::date) > 0
              THEN 'Em atraso'
            ELSE 'Em aberto'
          END
     FROM fin_receitas_parcelas x
    WHERE x.receita_id = a.receita_id AND x.deleted_at IS NULL)`;

@Injectable()
export class AcordosService {
  private readonly logger = new Logger(AcordosService.name);

  constructor(
    @InjectRepository(AcordoEntity)
    private readonly repo: Repository<AcordoEntity>,
    @InjectRepository(AndamentoAcordoEntity)
    private readonly andamentosRepo: Repository<AndamentoAcordoEntity>,
    private readonly processos: ProcessosService,
    private readonly financeiro: FinanceiroService,
    private readonly modulos: TenantModulesService,
  ) {}

  // ─── Listas da janela ───────────────────────────────────────────────────────

  /** Itens das listas da janela do acordo, num só pedido. */
  async opcoes() {
    const m = this.repo.manager;
    const tabela = (tipo: string) =>
      consultar<{ id: number; descricao: string }>(
        m,
        `SELECT id, descricao FROM tabelas_itens
          WHERE tipo = $1 AND ativo AND deleted_at IS NULL ORDER BY descricao`,
        [tipo],
      );
    const [fases, situacoes, formas, servicos, escritorios, modelosBoleto] =
      await Promise.all([
        tabela('fases-acordo'),
        tabela('situacoes-acordo'),
        tabela('opcoes-pagamento'),
        consultar<{ id: number; descricao: string }>(
          m,
          `SELECT id, descricao FROM servicos ORDER BY descricao`,
        ),
        consultar<{ id: number; descricao: string }>(
          m,
          `SELECT id, escritorio AS descricao FROM escritorios
            WHERE deleted_at IS NULL ORDER BY escritorio`,
        ),
        consultar<{ id: number; descricao: string }>(
          m,
          `SELECT id, concat_ws(' - ', nullif(modelo, ''), nullif(banco, '')) AS descricao
             FROM fin_config_boletos WHERE deleted_at IS NULL ORDER BY id`,
        ),
      ]);
    return { fases, situacoes, formas, servicos, escritorios, modelosBoleto };
  }

  // ─── Lista ──────────────────────────────────────────────────────────────────

  private readonly select = `
    SELECT a.id, a.processo_id AS "processoId", p.pasta, p.numero,
           (SELECT pe.nome FROM jur_processo_partes x JOIN pessoas pe ON pe.id = x.pessoa_id
             WHERE x.processo_id = p.id AND x.polo = 'cliente' AND x.principal) AS cliente,
           a.devedor_id AS "devedorId", d.nome AS devedor,
           to_char(a.data_registro, 'YYYY-MM-DD') AS "dataRegistro",
           a.valor_inicial::float AS "valorInicial", a.valor_limite::float AS "valorLimite",
           a.fase_id AS "faseId", f.descricao AS fase,
           a.situacao_id AS "situacaoId", s.descricao AS situacao,
           to_char(a.data_homologacao, 'YYYY-MM-DD') AS "dataHomologacao",
           a.valor_homologado::float AS "valorHomologado",
           ${SQL_PARCELAMENTO} AS parcelamento,
           (a.sentenca_path IS NOT NULL) AS "temSentenca"
      FROM jur_acordos a
      LEFT JOIN jur_processos p ON p.id = a.processo_id AND p.deleted_at IS NULL
      LEFT JOIN pessoas d ON d.id = a.devedor_id
      LEFT JOIN tabelas_itens f ON f.id = a.fase_id
      LEFT JOIN tabelas_itens s ON s.id = a.situacao_id
     WHERE a.deleted_at IS NULL AND (a.processo_id IS NULL OR p.id IS NOT NULL)`;

  async listar(f: ListarAcordosDto) {
    const { page = 1, limit = 20 } = f;
    const where: string[] = [];
    const params: unknown[] = [];
    const filtro = (sql: string, valor: unknown) => {
      if (valor === undefined || valor === null || valor === '') return;
      params.push(valor);
      where.push(sql.replace('?', `$${params.length}`));
    };
    filtro('a.processo_id = ?', f.processoId);
    filtro('a.devedor_id = ?', f.devedorId);
    filtro('a.data_registro >= ?', f.registroDe);
    filtro('a.data_registro <= ?', f.registroAte);
    filtro('a.data_homologacao >= ?', f.homologadoDe);
    filtro('a.data_homologacao <= ?', f.homologadoAte);
    filtro('a.fase_id = ?', f.faseId);
    filtro('a.situacao_id = ?', f.situacaoId);
    if (f.homologacao === 'homologados')
      where.push('a.data_homologacao IS NOT NULL');
    if (f.homologacao === 'em-andamento')
      where.push('a.data_homologacao IS NULL');
    const busca = f.busca?.trim();
    if (busca) {
      params.push(like(busca));
      const n = `$${params.length}`;
      where.push(
        `(p.pasta ILIKE ${n} OR p.numero ILIKE ${n} OR d.nome ILIKE ${n} OR a.observacoes ILIKE ${n})`,
      );
    }
    const base = `${this.select}${where.map((w) => ` AND ${w}`).join('')}`;
    const colunas: Record<NonNullable<ListarAcordosDto['ordem']>, string> = {
      pasta: 'p.pasta',
      devedor: 'd.nome',
      dataRegistro: 'a.data_registro',
      valorInicial: 'a.valor_inicial',
      situacao: 's.descricao',
      dataHomologacao: 'a.data_homologacao',
      id: 'a.id',
    };
    const ordem = colunas[f.ordem ?? 'dataRegistro'];
    const direcao = f.direcao === 'asc' ? 'ASC' : 'DESC';
    const m = this.repo.manager;
    const [{ total }] = await consultar<{ total: number }>(
      m,
      `SELECT count(*)::int AS total FROM (${base}) t`,
      params,
    );
    const data = await consultar<LinhaAcordo>(
      m,
      `${base} ORDER BY ${ordem} ${direcao} NULLS LAST, a.id DESC
       LIMIT ${limit} OFFSET ${(page - 1) * limit}`,
      params,
    );
    return {
      data,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  // ─── Acordo aberto na janela ────────────────────────────────────────────────

  private async carregar(id: number): Promise<AcordoEntity> {
    const a = await this.repo.findOne({ where: { id } });
    if (!a) throw new NotFoundException('Acordo não encontrado');
    return a;
  }

  async buscar(id: number) {
    const a = await this.carregar(id);
    const [linha] = await consultar<LinhaAcordo>(
      this.repo.manager,
      `${this.select} AND a.id = $1`,
      [id],
    );
    if (!linha) throw new NotFoundException('Acordo não encontrado');
    return {
      ...linha,
      observacoes: a.observacoes,
      valorIndenizacao: a.valorIndenizacao,
      valorSucumbencia: a.valorSucumbencia,
      sentencaNome: a.sentencaNome,
      servicoId: a.servicoId,
      formaPagamentoId: a.formaPagamentoId,
      modeloBoletoId: a.modeloBoletoId,
      escritorioId: a.escritorioId,
      enviaEmail: a.enviaEmail,
      enviaWhatsapp: a.enviaWhatsapp,
      entradaData: a.entradaData,
      entradaValor: a.entradaValor,
      parcelamentos: a.parcelamentos ?? [],
      boletos: (a.boletosIds ?? []).length,
      parcelas: await this.parcelasDe(a),
      andamentos: await this.andamentos(id),
    };
  }

  // ─── Gravação ───────────────────────────────────────────────────────────────

  async criar(dto: AcordoDto, user: JwtPayload) {
    const dados = stripProtectedFields(dto) as Campos;
    if (!dto.processoId && !dto.devedorId)
      throw new BadRequestException(
        'Informe o processo ou, para acordo extrajudicial, o devedor.',
      );
    const processo = await this.processoDo(dto.processoId);
    await this.conferir(dados);
    const acordo = await this.repo.save(
      this.repo.create({
        ...this.colunas(dados),
        processoId: dto.processoId ?? null,
        createdBy: user.sub,
      }),
    );
    await this.gerarFinanceiro(acordo, processo, user);
    return this.buscar(acordo.id);
  }

  async atualizar(id: number, dto: UpdateAcordoDto, user: JwtPayload) {
    const atual = await this.carregar(id);
    const completo = { ...atual, ...stripProtectedFields(dto) } as Campos;
    if (!atual.processoId && !completo.devedorId)
      throw new BadRequestException('Acordo extrajudicial precisa do devedor.');
    await this.conferir(completo);
    const novo = { ...atual, ...this.colunas(completo) };
    // Confere as parcelas antes de gravar: com parcela paga, nada muda.
    const processo = await this.processoDo(atual.processoId);
    await this.gerarFinanceiro(novo, processo, user, true);
    await this.repo.update({ id }, this.colunas(completo));
    await this.gerarFinanceiro(await this.carregar(id), processo, user);
    return this.buscar(id);
  }

  /** Exclui o acordo e a receita gerada. Com parcela paga, recusa. */
  async remover(id: number): Promise<void> {
    const acordo = await this.carregar(id);
    const parcelas = await this.parcelasDe(acordo);
    if (parcelas.some((p) => p.paga))
      throw new ConflictException(
        'Este acordo tem parcelas pagas. Estorne os pagamentos antes de excluir.',
      );
    await this.desfazerFinanceiro(acordo);
    await this.repo.softDelete({ id });
  }

  /** Pasta e número para as descrições; acordo extrajudicial não tem processo. */
  private async processoDo(processoId: number | null | undefined) {
    return processoId
      ? this.processos.resumo(processoId)
      : { pasta: null, numero: null };
  }

  private colunas(d: Campos) {
    return {
      devedorId: d.devedorId ?? null,
      dataRegistro: d.dataRegistro,
      valorInicial: d.valorInicial ?? null,
      valorLimite: d.valorLimite ?? null,
      faseId: d.faseId ?? null,
      situacaoId: d.situacaoId ?? null,
      observacoes: d.observacoes ?? null,
      dataHomologacao: d.dataHomologacao ?? null,
      valorHomologado: d.valorHomologado ?? null,
      valorIndenizacao: d.valorIndenizacao ?? null,
      valorSucumbencia: d.valorSucumbencia ?? null,
      servicoId: d.servicoId ?? null,
      formaPagamentoId: d.formaPagamentoId ?? null,
      modeloBoletoId: d.modeloBoletoId ?? null,
      escritorioId: d.escritorioId ?? null,
      enviaEmail: d.enviaEmail ?? false,
      enviaWhatsapp: d.enviaWhatsapp ?? false,
      entradaData: d.entradaData ?? null,
      entradaValor: d.entradaValor ?? null,
      parcelamentos: (d.parcelamentos ?? []).map((p) => ({
        qtd: p.qtd,
        valor: p.valor,
        primeiroVencimento: p.primeiroVencimento,
      })),
    };
  }

  private async conferir(d: Campos) {
    await conferirExistem(this.repo.manager, [
      [
        'SELECT 1 FROM pessoas WHERE id = $1 AND deleted_at IS NULL',
        d.devedorId,
        'Devedor não encontrado.',
      ],
      [itemDaTabela('fases-acordo'), d.faseId, 'Fase do acordo inválida.'],
      [
        itemDaTabela('situacoes-acordo'),
        d.situacaoId,
        'Situação do acordo inválida.',
      ],
      [
        itemDaTabela('opcoes-pagamento'),
        d.formaPagamentoId,
        'Forma de pagamento inválida.',
      ],
      [
        'SELECT 1 FROM servicos WHERE id = $1',
        d.servicoId,
        'Item de venda inválido.',
      ],
      [
        'SELECT 1 FROM escritorios WHERE id = $1 AND deleted_at IS NULL',
        d.escritorioId,
        'Escritório inválido.',
      ],
      [
        'SELECT 1 FROM fin_config_boletos WHERE id = $1 AND deleted_at IS NULL',
        d.modeloBoletoId,
        'Modelo de boleto inválido.',
      ],
    ]);
  }

  // ─── Parcelas no Financeiro ─────────────────────────────────────────────────

  private async parcelasDe(a: AcordoEntity): Promise<ParcelaAcordo[]> {
    if (!a.receitaId) return [];
    const hoje = hojeEmBrasilia();
    const ps = await this.financeiro.findParcelasReceita(a.receitaId);
    return ps.map((p) => {
      const paga = p.status === 'quitado';
      const vencimento = String(p.vencimento).slice(0, 10);
      return {
        id: p.id,
        numero: p.numeroParcela,
        vencimento,
        valor: Number(p.valor),
        dataRecebimento: p.dataRecebimento
          ? String(p.dataRecebimento).slice(0, 10)
          : null,
        valorRecebido:
          p.valorRecebido === null ? null : Number(p.valorRecebido),
        paga,
        atrasada: !paga && vencimento < hoje,
      };
    });
  }

  /**
   * Acerta a receita do acordo com a entrada e os parcelamentos. Sem mudança nas
   * datas e valores, não mexe em nada. Com `soConferir`, só recusa a mudança quando
   * já há parcela paga.
   */
  private async gerarFinanceiro(
    acordo: AcordoEntity,
    processo: { pasta: string | null; numero: string | null },
    user: JwtPayload,
    soConferir = false,
  ): Promise<void> {
    const plano = parcelasDoAcordo(acordo);
    const atuais = await this.parcelasDe(acordo);
    if (mesmasParcelas(atuais, plano)) return;
    if (atuais.some((p) => p.paga))
      throw new ConflictException(
        'Este acordo tem parcelas pagas. Estorne os pagamentos antes de mudar a entrada ou o parcelamento.',
      );
    if (soConferir) return;

    await this.desfazerFinanceiro(acordo);
    acordo.receitaId = null;
    acordo.boletosIds = [];
    if (plano.length) {
      const total = totalDasParcelas(plano);
      const ref = processo.pasta || processo.numero || `#${acordo.processoId}`;
      const descricao = acordo.processoId
        ? `Acordo judicial nº ${acordo.id} - processo ${ref}`
        : `Acordo extrajudicial nº ${acordo.id}`;
      const receita = await this.financeiro.createReceita({
        data: acordo.dataRegistro,
        clienteId: acordo.devedorId,
        escritorioId: acordo.escritorioId,
        observacoes: descricao,
        totalLiquido: total,
        parcelas: plano.map((p) => ({
          numeroParcela: p.numero,
          valor: p.valor,
          vencimento: p.vencimento,
          status: 'aberto',
          documento: `${p.descricao} ${p.numero}/${plano.length}`,
        })),
      });
      acordo.receitaId = receita.id;
      const [item] = acordo.servicoId
        ? await consultar<{ descricao: string }>(
            this.repo.manager,
            'SELECT descricao FROM servicos WHERE id = $1',
            [acordo.servicoId],
          )
        : [];
      await this.financeiro.createItemReceita(receita.id, {
        descricao: item?.descricao ?? 'Acordo judicial',
        complemento: descricao,
        qtd: 1,
        valorUnitario: total,
      });
      if (await this.geraBoletos(acordo.formaPagamentoId, user)) {
        const [devedor] = acordo.devedorId
          ? await consultar<{ nome: string }>(
              this.repo.manager,
              'SELECT nome FROM pessoas WHERE id = $1',
              [acordo.devedorId],
            )
          : [];
        for (const p of plano) {
          const b = await this.financeiro.createBoleto({
            escritorioId: acordo.escritorioId,
            modeloId: acordo.modeloBoletoId,
            pessoaId: acordo.devedorId,
            clienteNome: devedor?.nome ?? null,
            itemVenda: item?.descricao ?? 'Acordo judicial',
            valor: p.valor,
            vencimento: p.vencimento,
            instrucoes: `${descricao} - ${p.descricao} ${p.numero}/${plano.length} - vencimento ${dataBr(p.vencimento)}`,
            enviarEmail: acordo.enviaEmail,
          });
          acordo.boletosIds.push(b.id);
        }
      }
    }
    await this.repo.update(
      { id: acordo.id },
      { receitaId: acordo.receitaId, boletosIds: acordo.boletosIds },
    );
  }

  /** Boletos só com forma de pagamento boleto e o Financeiro contratado. */
  private async geraBoletos(
    formaId: number | null,
    user: JwtPayload,
  ): Promise<boolean> {
    if (!formaId) return false;
    if (
      !user.isMasterTenant &&
      !(await this.modulos.tenantHasModule(tenantIdOf(user), 'financeiro'))
    )
      return false;
    const [f] = await consultar<{ descricao: string }>(
      this.repo.manager,
      'SELECT descricao FROM tabelas_itens WHERE id = $1',
      [formaId],
    );
    return /boleto/i.test(f?.descricao ?? '');
  }

  /** Apaga a receita e os boletos gerados (só quando nenhuma parcela foi paga). */
  private async desfazerFinanceiro(acordo: AcordoEntity): Promise<void> {
    for (const id of acordo.boletosIds ?? [])
      await this.financeiro.removeBoleto(id).catch(() => undefined);
    if (acordo.receitaId)
      await this.financeiro.removeReceita(acordo.receitaId).catch((e) => {
        if (!(e instanceof NotFoundException)) throw e;
      });
  }

  async parcelas(id: number) {
    const parcelas = await this.parcelasDe(await this.carregar(id));
    return {
      parcelas,
      situacao: situacaoParcelamento(parcelas, hojeEmBrasilia()),
    };
  }

  private async parcelaDoAcordo(id: number, parcelaId: number) {
    const parcelas = await this.parcelasDe(await this.carregar(id));
    const parcela = parcelas.find((p) => p.id === parcelaId);
    if (!parcela) throw new NotFoundException('Parcela não encontrada');
    return parcela;
  }

  async pagar(id: number, parcelaId: number, dto: PagamentoParcelaDto) {
    await this.parcelaDoAcordo(id, parcelaId);
    await this.financeiro.quitarParcelaReceita(parcelaId, {
      dataRecebimento: dto.dataRecebimento,
      valorRecebido: dto.valorRecebido,
    });
    return this.parcelas(id);
  }

  async estornar(id: number, parcelaId: number) {
    const p = await this.parcelaDoAcordo(id, parcelaId);
    if (!p.paga) throw new ConflictException('Esta parcela não está paga.');
    await this.financeiro.estornarParcelaReceita(parcelaId);
    return this.parcelas(id);
  }

  // ─── Andamentos do acordo ───────────────────────────────────────────────────

  andamentos(acordoId: number) {
    return consultar<{
      id: number;
      data: string;
      texto: string;
      usuario: string | null;
    }>(
      this.repo.manager,
      `SELECT n.id, to_char(n.data, 'YYYY-MM-DD') AS data, n.texto, u.nome AS usuario
         FROM jur_acordos_andamentos n LEFT JOIN users u ON u.id = n.created_by
        WHERE n.acordo_id = $1 ORDER BY n.data DESC, n.id DESC`,
      [acordoId],
    );
  }

  async listarAndamentos(id: number) {
    await this.carregar(id);
    return this.andamentos(id);
  }

  async criarAndamento(id: number, dto: AndamentoAcordoDto, user: JwtPayload) {
    await this.carregar(id);
    await this.andamentosRepo.save(
      this.andamentosRepo.create({
        acordoId: id,
        data: dto.data,
        texto: dto.texto,
        createdBy: user.sub,
      }),
    );
    return this.andamentos(id);
  }

  async removerAndamento(id: number, andamentoId: number): Promise<void> {
    const r = await this.andamentosRepo.delete({
      id: andamentoId,
      acordoId: id,
    });
    if (!r.affected) throw new NotFoundException('Andamento não encontrado');
  }

  // ─── Sentença de homologação ────────────────────────────────────────────────

  private apagarArquivo(path: string | null) {
    if (!path) return;
    try {
      const full = resolveUploadedPath(PASTA_SENTENCAS, path);
      if (existsSync(full)) unlinkSync(full);
    } catch (e) {
      this.logger.warn(
        `Arquivo da sentença não apagado: ${(e as Error).message}`,
      );
    }
  }

  async anexarSentenca(id: number, file: Express.Multer.File) {
    const a = await this.carregar(id);
    this.apagarArquivo(a.sentencaPath);
    await this.repo.update(
      { id },
      {
        sentencaNome: file.originalname,
        sentencaPath: file.path,
        sentencaMime: file.mimetype,
        sentencaSize: file.size,
      },
    );
    return this.buscar(id);
  }

  async sentenca(id: number) {
    const a = await this.carregar(id);
    if (!a.sentencaPath)
      throw new NotFoundException('Este acordo não tem sentença anexada.');
    return {
      path: resolveUploadedPath(PASTA_SENTENCAS, a.sentencaPath),
      mime: a.sentencaMime,
      nome: a.sentencaNome,
    };
  }

  async removerSentenca(id: number): Promise<void> {
    const a = await this.carregar(id);
    this.apagarArquivo(a.sentencaPath);
    await this.repo.update(
      { id },
      {
        sentencaNome: null,
        sentencaPath: null,
        sentencaMime: null,
        sentencaSize: null,
      },
    );
  }
}
