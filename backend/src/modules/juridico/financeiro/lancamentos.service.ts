/*
 * LancamentosService — Financeiro jurídico: débitos e créditos de um processo, com o
 * valor previsto, o realizado e o saldo acumulado.
 * Cada cliente tem o próprio banco: as consultas não filtram por cliente.
 */
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { stripProtectedFields } from 'src/common/tenant';
import { JwtPayload } from 'src/modules/auth/interfaces/jwt-payload.interface';
import { consultar } from '../consultar';
import { ProcessosService } from '../processos/processos.service';
import { LancamentoEntity } from './financeiro-processo.entity';
import { conferirExistem, itemDaTabela } from './conferir';
import { saldoDosLancamentos } from './regras';
import {
  LancamentoDto,
  UpdateLancamentoDto,
} from './dto/financeiro-processo.dto';

export interface LinhaLancamento {
  id: number;
  processoId: number;
  tipo: 'D' | 'C';
  dataPrevista: string;
  valorPrevisto: number;
  tipoMovimentoId: number | null;
  tipoMovimento: string | null;
  observacoes: string | null;
  dataRealizado: string | null;
  valorRealizado: number | null;
  dataAutorizacao: string | null;
  autorizadoPor: string | null;
  autorizadoPorNome: string | null;
}

type Campos = Omit<LancamentoDto, 'processoId'>;

@Injectable()
export class LancamentosService {
  constructor(
    @InjectRepository(LancamentoEntity)
    private readonly repo: Repository<LancamentoEntity>,
    private readonly processos: ProcessosService,
  ) {}

  private async linhas(where: string, params: unknown[]) {
    const linhas = await consultar<LinhaLancamento>(
      this.repo.manager,
      `SELECT l.id, l.processo_id AS "processoId", l.tipo,
              to_char(l.data_prevista, 'YYYY-MM-DD') AS "dataPrevista",
              l.valor_previsto::float AS "valorPrevisto",
              l.tipo_movimento_id AS "tipoMovimentoId", t.descricao AS "tipoMovimento",
              l.observacoes,
              to_char(l.data_realizado, 'YYYY-MM-DD') AS "dataRealizado",
              l.valor_realizado::float AS "valorRealizado",
              to_char(l.data_autorizacao, 'YYYY-MM-DD') AS "dataAutorizacao",
              l.autorizado_por AS "autorizadoPor", u.nome AS "autorizadoPorNome"
         FROM jur_lancamentos l
         LEFT JOIN tabelas_itens t ON t.id = l.tipo_movimento_id
         LEFT JOIN users u ON u.id = l.autorizado_por
        WHERE l.deleted_at IS NULL AND ${where}
        ORDER BY l.data_prevista, l.id`,
      params,
    );
    return linhas;
  }

  /** Lançamentos do processo com o saldo linha a linha e os totais. */
  async listar(processoId: number) {
    const processo = await this.processos.resumo(processoId);
    const { linhas, totais } = saldoDosLancamentos(
      await this.linhas('l.processo_id = $1', [processoId]),
    );
    return { processo, linhas, totais };
  }

  async buscar(id: number) {
    const [linha] = await this.linhas('l.id = $1', [id]);
    if (!linha) throw new NotFoundException('Lançamento não encontrado');
    return linha;
  }

  async criar(dto: LancamentoDto, user: JwtPayload) {
    const dados = stripProtectedFields(dto) as Campos;
    await this.processos.resumo(dto.processoId);
    await this.conferir(dados);
    const salvo = await this.repo.save(
      this.repo.create({
        ...this.colunas(dados),
        processoId: dto.processoId,
        createdBy: user.sub,
      }),
    );
    return this.buscar(salvo.id);
  }

  async atualizar(id: number, dto: UpdateLancamentoDto) {
    const atual = await this.repo.findOne({ where: { id } });
    if (!atual) throw new NotFoundException('Lançamento não encontrado');
    const completo = { ...atual, ...stripProtectedFields(dto) } as Campos;
    await this.conferir(completo);
    await this.repo.update({ id }, this.colunas(completo));
    return this.buscar(id);
  }

  async remover(id: number): Promise<void> {
    if (!(await this.repo.exists({ where: { id } })))
      throw new NotFoundException('Lançamento não encontrado');
    await this.repo.softDelete({ id });
  }

  private colunas(d: Campos) {
    return {
      tipo: d.tipo,
      dataPrevista: d.dataPrevista,
      valorPrevisto: d.valorPrevisto,
      tipoMovimentoId: d.tipoMovimentoId ?? null,
      observacoes: d.observacoes ?? null,
      dataRealizado: d.dataRealizado ?? null,
      valorRealizado: d.valorRealizado ?? null,
      dataAutorizacao: d.dataAutorizacao ?? null,
      autorizadoPor: d.autorizadoPor ?? null,
    };
  }

  private async conferir(d: Campos) {
    const temData = !!d.dataRealizado;
    const temValor =
      d.valorRealizado !== null && d.valorRealizado !== undefined;
    if (temData !== temValor)
      throw new BadRequestException(
        'Para o realizado, informe a data e o valor.',
      );
    await conferirExistem(this.repo.manager, [
      [
        itemDaTabela('tipos-movimento'),
        d.tipoMovimentoId,
        'Tipo de movimento inválido.',
      ],
      [
        'SELECT 1 FROM users WHERE id = $1 AND deleted_at IS NULL',
        d.autorizadoPor,
        'Usuário que autorizou não encontrado.',
      ],
    ]);
  }
}
