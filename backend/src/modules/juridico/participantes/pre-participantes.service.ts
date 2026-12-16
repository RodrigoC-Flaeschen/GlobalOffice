/*
 * Pré-participantes: partes que os robôs encontram nas publicações e que ainda não estão
 * cadastradas. Cada uma vira cliente, parte contrária, advogado ou advogado contrário
 * (cadastro novo ou vínculo com um que já existe) e entra no processo; ou é descartada.
 * Cada cliente tem o próprio banco: as consultas não filtram por cliente.
 */
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, Repository } from 'typeorm';
import { JwtPayload } from 'src/modules/auth/interfaces/jwt-payload.interface';
import { CadastrosService } from 'src/modules/cadastros/cadastros.service';
import { PessoasService } from 'src/modules/pessoas/pessoas.service';
import { consultar } from '../consultar';
import { ProcessosService } from '../processos/processos.service';
import {
  ListarPreParticipantesDto,
  PreParticipanteDto,
  ResolverPreParticipanteDto,
} from './dto/participantes.dto';
import { Destino, PreParticipanteEntity } from './participantes.entity';
import { tipoPessoa } from './regras';

export interface LinhaPreParticipante {
  id: number;
  nome: string;
  documento: string | null;
  tipo: string | null;
  situacao: PreParticipanteEntity['situacao'];
  destino: Destino | null;
  publicacaoId: number | null;
  dataPublicacao: string | null;
  processoId: number | null;
  pasta: string | null;
  numero: string | null;
}

const TABELA_DESTINO: Record<Destino, string> = {
  cliente: 'pessoas',
  adverso: 'pessoas',
  advogado: 'advogados',
  'advogado-contrario': 'advogados_contrarios',
};

/** Um cadastro que já existe no processo não é erro: o vínculo já está feito. */
const ignorarRepetido = (e: unknown) => {
  if (!(e instanceof ConflictException)) throw e;
};

@Injectable()
export class PreParticipantesService {
  constructor(
    @InjectRepository(PreParticipanteEntity)
    private readonly repo: Repository<PreParticipanteEntity>,
    private readonly processos: ProcessosService,
    private readonly pessoas: PessoasService,
    private readonly cadastros: CadastrosService,
  ) {}

  async listar(f: ListarPreParticipantesDto) {
    const { page = 1, limit = 20 } = f;
    const qb = this.repo
      .createQueryBuilder('x')
      .leftJoin('jur_publicacoes', 'pu', 'pu.id = x.publicacao_id')
      .leftJoin(
        'jur_processos',
        'pr',
        'pr.id = x.processo_id AND pr.deleted_at IS NULL',
      );
    const situacao = f.situacao ?? 'pendente';
    if (situacao !== 'todos') qb.andWhere('x.situacao = :s', { s: situacao });
    if (f.processoId) qb.andWhere('x.processo_id = :p', { p: f.processoId });
    if (f.busca?.trim())
      qb.andWhere(
        new Brackets((w) =>
          w
            .where('x.nome ILIKE :b')
            .orWhere('x.documento ILIKE :b')
            .orWhere('x.tipo ILIKE :b')
            .orWhere('pr.pasta ILIKE :b')
            .orWhere('pr.numero ILIKE :b'),
        ),
        { b: `%${f.busca.trim().replace(/[%_\\]/g, '\\$&')}%` },
      );
    const total = await qb.clone().getCount();
    const colunas = {
      nome: 'x.nome',
      tipo: 'x.tipo',
      processo: 'pr.pasta',
      id: 'x.id',
    };
    const data = await qb
      .select([
        'x.id AS id',
        'x.nome AS nome',
        'x.documento AS documento',
        'x.tipo AS tipo',
        'x.situacao AS situacao',
        'x.destino AS destino',
        'x.publicacao_id AS "publicacaoId"',
        `to_char(pu.data_publicacao, 'YYYY-MM-DD') AS "dataPublicacao"`,
        'pr.id AS "processoId"',
        'pr.pasta AS pasta',
        'pr.numero AS numero',
      ])
      .orderBy(
        colunas[f.ordem ?? 'nome'],
        f.direcao === 'desc' ? 'DESC' : 'ASC',
        'NULLS LAST',
      )
      .addOrderBy('x.id', 'ASC')
      .offset((page - 1) * limit)
      .limit(limit)
      .getRawMany<LinhaPreParticipante>();
    return {
      data,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  private async existe(id: number) {
    const x = await this.repo.findOne({ where: { id } });
    if (!x) throw new NotFoundException('Pré-participante não encontrado');
    return x;
  }

  /** Inclui um participante (pelos robôs ou à mão). O processo vem da publicação. */
  async criar(dto: PreParticipanteDto) {
    let processoId = dto.processoId ?? null;
    if (dto.publicacaoId) {
      const [pu] = await consultar<{ processoId: number | null }>(
        this.repo.manager,
        `SELECT processo_id AS "processoId" FROM jur_publicacoes WHERE id = $1 AND deleted_at IS NULL`,
        [dto.publicacaoId],
      );
      if (!pu) throw new BadRequestException('Publicação inválida.');
      processoId = processoId ?? pu.processoId;
    }
    if (processoId) await this.processos.resumo(processoId);
    const salvo = await this.repo.save(
      this.repo.create({
        nome: dto.nome.trim(),
        documento: dto.documento ?? null,
        tipo: dto.tipo ?? null,
        publicacaoId: dto.publicacaoId ?? null,
        processoId,
      }),
    );
    return salvo;
  }

  private async pendente(id: number) {
    const x = await this.existe(id);
    if (x.situacao !== 'pendente')
      throw new ConflictException('Este participante já foi resolvido.');
    return x;
  }

  /** Confere que o cadastro escolhido para o vínculo existe. */
  private async conferir(destino: Destino, id: number) {
    const r = await consultar(
      this.repo.manager,
      `SELECT 1 FROM ${TABELA_DESTINO[destino]} WHERE id = $1`,
      [id],
    );
    if (!r.length)
      throw new BadRequestException('Cadastro escolhido inválido.');
    return id;
  }

  /** Cadastro novo com o nome (e o documento) que saiu na publicação. */
  private async cadastrar(
    x: PreParticipanteEntity,
    destino: Destino,
    user: JwtPayload,
  ) {
    if (destino === 'cliente' || destino === 'adverso') {
      const tipo = tipoPessoa(x.documento);
      const p = (await this.pessoas.create(user, {
        tipo,
        nome: x.nome,
        ...(tipo === 'pj' ? { razaoSocial: x.nome } : {}),
        ...(x.documento ? { cpfCnpj: x.documento } : {}),
      })) as { id: number };
      return p.id;
    }
    if (destino === 'advogado')
      return (await this.cadastros.createAdvogado({ nome: x.nome })).id;
    return (await this.cadastros.createAdvContrario({ nome: x.nome })).id;
  }

  /** Coloca o cadastro no processo da publicação (se houver). */
  private async noProcesso(processoId: number, destino: Destino, id: number) {
    if (destino === 'cliente' || destino === 'adverso')
      await this.processos
        .adicionarParte(processoId, {
          polo: destino === 'cliente' ? 'cliente' : 'contraria',
          pessoaId: id,
        })
        .catch(ignorarRepetido);
    else if (destino === 'advogado')
      await this.processos
        .adicionarAdvogado(processoId, { advogadoId: id })
        .catch(ignorarRepetido);
    // O processo guarda um advogado contrário só: entra se o campo estiver vazio.
    else
      await this.repo.manager.query(
        `UPDATE jur_processos SET advogado_contrario_id = $1
          WHERE id = $2 AND advogado_contrario_id IS NULL`,
        [id, processoId],
      );
  }

  async resolver(
    id: number,
    dto: ResolverPreParticipanteDto,
    user: JwtPayload,
  ) {
    const x = await this.pendente(id);
    const destinoId = dto.id
      ? await this.conferir(dto.destino, dto.id)
      : await this.cadastrar(x, dto.destino, user);
    if (x.processoId)
      await this.noProcesso(x.processoId, dto.destino, destinoId);
    await this.repo.update(
      { id },
      {
        situacao: 'cadastrado',
        destino: dto.destino,
        destinoId,
        resolvidoEm: new Date(),
        resolvidoPor: user.sub,
      },
    );
    return { id, destino: dto.destino, destinoId };
  }

  async descartar(id: number, user: JwtPayload) {
    await this.pendente(id);
    await this.repo.update(
      { id },
      {
        situacao: 'descartado',
        resolvidoEm: new Date(),
        resolvidoPor: user.sub,
      },
    );
  }
}
