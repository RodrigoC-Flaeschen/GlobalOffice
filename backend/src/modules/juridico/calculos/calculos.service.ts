/*
 * Atualização monetária (Jurídico › Cálculos): processa o cálculo com o índice de
 * correção do banco central e guarda/recupera os parâmetros por referência.
 */
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { stripProtectedFields } from 'src/common/tenant';
import { IndicesCorrecaoService } from 'src/modules/indices-correcao/indices-correcao.service';
import { JwtPayload } from 'src/modules/auth/interfaces/jwt-payload.interface';
import { consultar } from '../consultar';
import { conferirExistem } from '../financeiro/conferir';
import { calcularAtualizacao } from './atualizacao';
import { CalculoEntity } from './calculo.entity';
import {
  ParametrosCalculoDto,
  ProcessarCalculoDto,
  SalvarCalculoDto,
} from './dto/calculo.dto';

export interface CabecalhoCalculo {
  cliente: string | null;
  processo: string | null;
  foro: string | null;
  autor: string | null;
  reu: string | null;
}

@Injectable()
export class CalculosService {
  constructor(
    @InjectRepository(CalculoEntity)
    private readonly repo: Repository<CalculoEntity>,
    private readonly indices: IndicesCorrecaoService,
  ) {}

  private get m() {
    return this.repo.manager;
  }

  /** Índices que podem ser usados e o último mês publicado de cada um. */
  async listarIndices() {
    const tipos = await this.indices.listarTipos();
    return Promise.all(
      tipos.map(async (indice) => ({
        indice,
        ultimoMes: await this.indices.ultimoMes(indice),
      })),
    );
  }

  private async conferir(d: ParametrosCalculoDto) {
    if (d.indice && !(await this.indices.listarTipos()).includes(d.indice))
      throw new BadRequestException('Índice de correção não encontrado.');
    await conferirExistem(this.m, [
      [
        'SELECT 1 FROM pessoas WHERE id = $1 AND deleted_at IS NULL',
        d.clienteId,
        'Cliente não encontrado',
      ],
      [
        'SELECT 1 FROM jur_processos WHERE id = $1 AND deleted_at IS NULL',
        d.processoId,
        'Processo não encontrado',
      ],
    ]);
  }

  /** Cliente, processo, foro, autor e réu para o cabeçalho do resultado. */
  private async cabecalho(d: {
    clienteId?: number | null;
    processoId?: number | null;
  }): Promise<CabecalhoCalculo> {
    const [p] = d.processoId
      ? await consultar<CabecalhoCalculo & { clienteProcesso: string | null }>(
          this.m,
          `SELECT concat_ws(' · ', p.pasta, p.numero) AS processo,
                  COALESCE(NULLIF(f.sigla, ''), f.descricao) AS foro,
                  (SELECT x.nome FROM jur_processo_partes pp JOIN pessoas x ON x.id = pp.pessoa_id
                    WHERE pp.processo_id = p.id AND pp.polo = 'cliente' AND pp.principal LIMIT 1) AS autor,
                  (SELECT x.nome FROM jur_processo_partes pp JOIN pessoas x ON x.id = pp.pessoa_id
                    WHERE pp.processo_id = p.id AND pp.polo = 'contraria' AND pp.principal LIMIT 1) AS reu
             FROM jur_processos p LEFT JOIN jur_foros f ON f.id = p.foro_id
            WHERE p.id = $1`,
          [d.processoId],
        )
      : [];
    const [c] = d.clienteId
      ? await consultar<{ nome: string }>(
          this.m,
          'SELECT nome FROM pessoas WHERE id = $1',
          [d.clienteId],
        )
      : [];
    return {
      cliente: c?.nome ?? p?.autor ?? null,
      processo: p?.processo || null,
      foro: p?.foro ?? null,
      autor: p?.autor ?? null,
      reu: p?.reu ?? null,
    };
  }

  async processar(dto: ProcessarCalculoDto) {
    const d = stripProtectedFields(dto) as ProcessarCalculoDto;
    await this.conferir(d);
    const datas = [
      ...d.lancamentos.map((l) => l.data),
      d.inicioCorrecao ?? d.dataAtualizacao,
    ];
    const inicio = datas.reduce((a, b) => (b < a ? b : a));
    const fatores = d.indice
      ? await this.indices.fatoresMensais(d.indice, inicio, d.dataAtualizacao)
      : null;
    return {
      ...calcularAtualizacao(d.lancamentos, d, fatores),
      cabecalho: await this.cabecalho(d),
      indice: d.indice
        ? { nome: d.indice, ultimoMes: await this.indices.ultimoMes(d.indice) }
        : null,
      dataAtualizacao: d.dataAtualizacao,
    };
  }

  // ─── Cálculos salvos ────────────────────────────────────────────────────────

  async listar() {
    return consultar<{
      id: number;
      referencia: string;
      cliente: string | null;
      processo: string | null;
      atualizadoEm: string;
    }>(
      this.m,
      `SELECT c.id, c.referencia, x.nome AS cliente,
              NULLIF(concat_ws(' · ', p.pasta, p.numero), '') AS processo,
              c.updated_at AS "atualizadoEm"
         FROM jur_calculos c
         LEFT JOIN pessoas x ON x.id = c.cliente_id
         LEFT JOIN jur_processos p ON p.id = c.processo_id
        WHERE c.deleted_at IS NULL
        ORDER BY c.updated_at DESC
        LIMIT 200`,
    );
  }

  private async carregar(id: number) {
    const c = await this.repo.findOne({ where: { id } });
    if (!c) throw new NotFoundException('Cálculo não encontrado');
    return c;
  }

  async buscar(id: number) {
    const c = await this.carregar(id);
    return {
      id: c.id,
      referencia: c.referencia,
      clienteId: c.clienteId,
      processoId: c.processoId,
      ...c.parametros,
      lancamentos: c.lancamentos,
      cabecalho: await this.cabecalho(c),
    };
  }

  private registro(d: SalvarCalculoDto): Partial<CalculoEntity> {
    const { referencia, clienteId, processoId, lancamentos, ...parametros } = d;
    return {
      referencia: referencia.trim(),
      clienteId: clienteId ?? null,
      processoId: processoId ?? null,
      parametros,
      lancamentos: lancamentos.map((l) => ({
        data: l.data,
        valor: l.valor,
        titulo: l.titulo?.trim() || null,
        tipo: l.tipo,
      })),
    };
  }

  async salvar(dto: SalvarCalculoDto, user: JwtPayload) {
    const d = stripProtectedFields(dto) as SalvarCalculoDto;
    await this.conferir(d);
    const r = await this.repo.insert({
      ...this.registro(d),
      createdBy: user.sub,
    });
    return this.buscar(r.identifiers[0].id as number);
  }

  async atualizar(id: number, dto: SalvarCalculoDto) {
    await this.carregar(id);
    const d = stripProtectedFields(dto) as SalvarCalculoDto;
    await this.conferir(d);
    await this.repo.update({ id }, this.registro(d));
    return this.buscar(id);
  }

  async remover(id: number): Promise<void> {
    await this.carregar(id);
    await this.repo.softDelete({ id });
  }
}
