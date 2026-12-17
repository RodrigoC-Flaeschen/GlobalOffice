/*
 * Jurisprudências do escritório: cadastro (registro) e pesquisa com filtros por listas,
 * datas e palavras na ementa e na decisão (todas / qualquer / sem as palavras).
 */
import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { existsSync, unlinkSync } from 'fs';
import { Repository } from 'typeorm';
import { stripProtectedFields } from 'src/common/tenant';
import { resolveUploadedPath } from 'src/common/upload/uploads';
import { JwtPayload } from 'src/modules/auth/interfaces/jwt-payload.interface';
import { consultar } from '../consultar';
import { conferirExistem, itemDaTabela } from '../financeiro/conferir';
import { condicoesDeTexto } from './busca';
import { JurisprudenciaEntity } from './jurisprudencia.entity';
import {
  JurisprudenciaDto,
  ListarJurisprudenciasDto,
  UpdateJurisprudenciaDto,
} from './dto/jurisprudencia.dto';

export const PASTA_JURISPRUDENCIAS = 'jurisprudencias';

const like = (s: string) => `%${s.replace(/[\\%_]/g, '\\$&')}%`;

export interface LinhaJurisprudencia {
  id: number;
  ramoDireitoId: number | null;
  ramoDireito: string | null;
  classeProcessoId: number | null;
  classeProcesso: string | null;
  orgaoJulgadorId: number | null;
  orgaoJulgador: string | null;
  relatorId: number | null;
  relator: string | null;
  dataJulgamento: string | null;
  dataPublicacao: string | null;
  publicacao: string | null;
  ementa: string;
  decisao: string | null;
  acordaoNome: string | null;
}

@Injectable()
export class JurisprudenciasService {
  private readonly logger = new Logger(JurisprudenciasService.name);

  constructor(
    @InjectRepository(JurisprudenciaEntity)
    private readonly repo: Repository<JurisprudenciaEntity>,
  ) {}

  private get m() {
    return this.repo.manager;
  }

  private readonly select = `
    SELECT j.id,
           j.ramo_direito_id AS "ramoDireitoId", rd.descricao AS "ramoDireito",
           j.classe_processo_id AS "classeProcessoId", cp.descricao AS "classeProcesso",
           j.orgao_julgador_id AS "orgaoJulgadorId", oj.descricao AS "orgaoJulgador",
           j.relator_id AS "relatorId", rl.descricao AS relator,
           to_char(j.data_julgamento, 'YYYY-MM-DD') AS "dataJulgamento",
           to_char(j.data_publicacao, 'YYYY-MM-DD') AS "dataPublicacao",
           j.publicacao, j.ementa, j.decisao, j.acordao_nome AS "acordaoNome"
      FROM jur_jurisprudencias j
      LEFT JOIN tabelas_itens rd ON rd.id = j.ramo_direito_id
      LEFT JOIN tabelas_itens cp ON cp.id = j.classe_processo_id
      LEFT JOIN tabelas_itens oj ON oj.id = j.orgao_julgador_id
      LEFT JOIN tabelas_itens rl ON rl.id = j.relator_id
     WHERE j.deleted_at IS NULL`;

  async listar(f: ListarJurisprudenciasDto) {
    const { page = 1, limit = 20 } = f;
    const where: string[] = [];
    const params: unknown[] = [];
    const param = (v: unknown) => {
      params.push(v);
      return `$${params.length}`;
    };
    const filtro = (sql: string, v: unknown) => {
      if (v !== undefined && v !== null && v !== '')
        where.push(sql.replace('?', param(v)));
    };
    filtro('j.ramo_direito_id = ?', f.ramoDireitoId);
    filtro('j.classe_processo_id = ?', f.classeProcessoId);
    filtro('j.orgao_julgador_id = ?', f.orgaoJulgadorId);
    filtro('j.relator_id = ?', f.relatorId);
    filtro('j.data_julgamento >= ?', f.julgamentoDe);
    filtro('j.data_julgamento <= ?', f.julgamentoAte);
    filtro('j.data_publicacao >= ?', f.publicacaoDe);
    filtro('j.data_publicacao <= ?', f.publicacaoAte);
    const publicacao = f.publicacao?.trim();
    if (publicacao)
      filtro('unaccent(j.publicacao) ILIKE unaccent(?)', like(publicacao));
    const busca = f.busca?.trim();
    if (busca)
      filtro(
        `unaccent(concat_ws(' ', cp.descricao, rd.descricao, oj.descricao, rl.descricao, j.publicacao, j.ementa, j.decisao)) ILIKE unaccent(?)`,
        like(busca),
      );
    where.push(
      ...condicoesDeTexto(
        'j.ementa',
        { todas: f.ementaTodas, qualquer: f.ementaQualquer, sem: f.ementaSem },
        param,
      ),
      ...condicoesDeTexto(
        'j.decisao',
        {
          todas: f.decisaoTodas,
          qualquer: f.decisaoQualquer,
          sem: f.decisaoSem,
        },
        param,
      ),
    );
    const base = `${this.select}${where.map((w) => ` AND ${w}`).join('')}`;
    const colunas: Record<
      NonNullable<ListarJurisprudenciasDto['ordem']>,
      string
    > = {
      ramoDireito: 'rd.descricao',
      classeProcesso: 'cp.descricao',
      orgaoJulgador: 'oj.descricao',
      dataJulgamento: 'j.data_julgamento',
      dataPublicacao: 'j.data_publicacao',
      publicacao: 'j.publicacao',
      id: 'j.id',
    };
    const ordem = colunas[f.ordem ?? 'dataJulgamento'];
    const direcao = f.direcao === 'asc' ? 'ASC' : 'DESC';
    const [{ total }] = await consultar<{ total: number }>(
      this.m,
      `SELECT count(*)::int AS total FROM (${base}) t`,
      params,
    );
    const data = await consultar<LinhaJurisprudencia>(
      this.m,
      `${base} ORDER BY ${ordem} ${direcao} NULLS LAST, j.id DESC
       LIMIT ${limit} OFFSET ${(page - 1) * limit}`,
      params,
    );
    return {
      data,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  private async carregar(id: number): Promise<JurisprudenciaEntity> {
    const j = await this.repo.findOne({ where: { id } });
    if (!j) throw new NotFoundException('Jurisprudência não encontrada');
    return j;
  }

  async buscar(id: number): Promise<LinhaJurisprudencia> {
    const [linha] = await consultar<LinhaJurisprudencia>(
      this.m,
      `${this.select} AND j.id = $1`,
      [id],
    );
    if (!linha) throw new NotFoundException('Jurisprudência não encontrada');
    return linha;
  }

  private async conferir(d: UpdateJurisprudenciaDto) {
    await conferirExistem(this.m, [
      [
        itemDaTabela('ramos-direito'),
        d.ramoDireitoId,
        'Ramo do direito não encontrado',
      ],
      [
        itemDaTabela('classe-processos'),
        d.classeProcessoId,
        'Classe do processo não encontrada',
      ],
      [
        itemDaTabela('orgao-julgador'),
        d.orgaoJulgadorId,
        'Órgão julgador não encontrado',
      ],
      [itemDaTabela('relatores'), d.relatorId, 'Relator não encontrado'],
    ]);
  }

  private campos(d: UpdateJurisprudenciaDto): Partial<JurisprudenciaEntity> {
    const campos: Record<string, unknown> = {};
    for (const k of [
      'ramoDireitoId',
      'classeProcessoId',
      'orgaoJulgadorId',
      'relatorId',
      'dataJulgamento',
      'dataPublicacao',
      'publicacao',
      'ementa',
      'decisao',
    ] as const) {
      const v = d[k];
      if (v !== undefined) campos[k] = typeof v === 'string' ? v.trim() : v;
    }
    return campos as Partial<JurisprudenciaEntity>;
  }

  async criar(dto: JurisprudenciaDto, user: JwtPayload) {
    const d = stripProtectedFields(dto) as JurisprudenciaDto;
    await this.conferir(d);
    const r = await this.repo.insert({
      ...this.campos(d),
      createdBy: user.sub,
    });
    return this.buscar(r.identifiers[0].id as number);
  }

  async atualizar(id: number, dto: UpdateJurisprudenciaDto) {
    await this.carregar(id);
    const d = stripProtectedFields(dto) as UpdateJurisprudenciaDto;
    await this.conferir(d);
    const campos = this.campos(d);
    if (Object.keys(campos).length) await this.repo.update({ id }, campos);
    return this.buscar(id);
  }

  async remover(id: number): Promise<void> {
    await this.carregar(id);
    await this.repo.softDelete({ id });
  }

  // ─── Acórdão (arquivo) ──────────────────────────────────────────────────────

  private apagarArquivo(path: string | null) {
    if (!path) return;
    try {
      const full = resolveUploadedPath(PASTA_JURISPRUDENCIAS, path);
      if (existsSync(full)) unlinkSync(full);
    } catch (e) {
      this.logger.warn(`Acórdão não apagado: ${(e as Error).message}`);
    }
  }

  async anexarAcordao(id: number, file: Express.Multer.File) {
    const j = await this.carregar(id);
    this.apagarArquivo(j.acordaoPath);
    await this.repo.update(
      { id },
      {
        acordaoNome: file.originalname,
        acordaoPath: file.path,
        acordaoMime: file.mimetype,
        acordaoSize: file.size,
      },
    );
    return this.buscar(id);
  }

  async acordao(id: number) {
    const j = await this.carregar(id);
    if (!j.acordaoPath)
      throw new NotFoundException('Esta jurisprudência não tem acórdão.');
    return {
      path: resolveUploadedPath(PASTA_JURISPRUDENCIAS, j.acordaoPath),
      mime: j.acordaoMime,
      nome: j.acordaoNome,
    };
  }

  async removerAcordao(id: number): Promise<void> {
    const j = await this.carregar(id);
    this.apagarArquivo(j.acordaoPath);
    await this.repo.update(
      { id },
      {
        acordaoNome: null,
        acordaoPath: null,
        acordaoMime: null,
        acordaoSize: null,
      },
    );
  }
}
