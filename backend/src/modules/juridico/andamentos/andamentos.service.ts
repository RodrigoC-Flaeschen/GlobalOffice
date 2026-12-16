/*
 * AndamentosService — andamentos do processo: lista, inclusão, alteração, exclusão e
 * aviso por e-mail aos advogados e ao gestor do processo.
 * Cada cliente tem o próprio banco: as consultas não filtram por cliente.
 */
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, Repository } from 'typeorm';
import { stripProtectedFields } from 'src/common/tenant';
import { JwtPayload } from 'src/modules/auth/interfaces/jwt-payload.interface';
import { AvisosJuridicoService, montarEmail } from '../avisos.service';
import { ProcessosService } from '../processos/processos.service';
import { AndamentoEntity } from './andamento.entity';
import {
  AndamentoDto,
  AvisoAndamentoDto,
  ListarAndamentosDto,
  UpdateAndamentoDto,
} from './dto/andamento.dto';
import { TarefasVinculadasService } from '../participantes/tarefas-vinculadas.service';

const like = (s: string) => `%${s.replace(/[\\%_]/g, '\\$&')}%`;
const dataBr = (iso: string | null) =>
  iso ? iso.slice(0, 10).split('-').reverse().join('/') : '';

@Injectable()
export class AndamentosService {
  constructor(
    @InjectRepository(AndamentoEntity)
    private readonly repo: Repository<AndamentoEntity>,
    private readonly processos: ProcessosService,
    private readonly avisos: AvisosJuridicoService,
    private readonly tarefas: TarefasVinculadasService,
  ) {}

  async listar(f: ListarAndamentosDto) {
    const { page = 1, limit = 20 } = f;
    await this.processos.resumo(f.processoId);
    const qb = this.repo
      .createQueryBuilder('a')
      .where('a.processo_id = :p', { p: f.processoId });
    const busca = f.busca?.trim();
    if (busca)
      qb.andWhere(
        new Brackets((w) =>
          w
            .where('a.andamento ILIKE :b')
            .orWhere('a.despacho ILIKE :b')
            .orWhere('a.detalhamento ILIKE :b')
            .orWhere('a.fonte ILIKE :b'),
        ),
        { b: like(busca) },
      );
    const [data, total] = await qb
      .orderBy('a.data', 'DESC')
      .addOrderBy('a.horario', 'DESC', 'NULLS LAST')
      .addOrderBy('a.id', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();
    return {
      data,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async buscar(id: number) {
    const a = await this.repo.findOne({ where: { id } });
    if (!a) throw new NotFoundException('Andamento não encontrado');
    return a;
  }

  async criar(dto: AndamentoDto, user: JwtPayload) {
    const { avisar, ...dados } = stripProtectedFields(dto);
    await this.processos.resumo(dto.processoId);
    const salvo = await this.repo.save(
      this.repo.create({
        ...dados,
        processoId: dto.processoId,
        origem: 'manual',
        createdBy: user.sub,
      }),
    );
    const aviso = avisar
      ? await this.avisar(salvo.id, avisar, user)
      : undefined;
    // Tarefas vinculadas (menu Processual): o texto do andamento pode disparar fluxos.
    const disparados = await this.tarefas.disparar(
      'processo',
      [dados.andamento, dados.detalhamento, dados.despacho]
        .filter(Boolean)
        .join('\n'),
      {
        processoId: dto.processoId,
        descricao: `andamento de ${dto.data.split('-').reverse().join('/')}`,
      },
      user,
    );
    const tarefas = disparados.reduce((n, d) => n + d.tarefas, 0);
    return { ...(await this.buscar(salvo.id)), aviso, tarefas };
  }

  async atualizar(id: number, dto: UpdateAndamentoDto, user: JwtPayload) {
    const { avisar, ...dados } = stripProtectedFields(dto);
    await this.buscar(id);
    if (Object.keys(dados).length) await this.repo.update({ id }, dados);
    const aviso = avisar ? await this.avisar(id, avisar, user) : undefined;
    return { ...(await this.buscar(id)), aviso };
  }

  async remover(id: number): Promise<void> {
    await this.buscar(id);
    await this.repo.softDelete({ id });
  }

  /** Envia o andamento por e-mail (também usado pelo botão da lista). */
  async avisar(id: number, quem: AvisoAndamentoDto, user: JwtPayload) {
    const a = await this.buscar(id);
    const p = await this.processos.resumo(a.processoId);
    const titulo = `Andamento no processo ${p.pasta ?? p.numero ?? p.id}`;
    const html = montarEmail(titulo, [
      ['Pasta', p.pasta],
      ['Processo', p.numero],
      ['Cliente', p.cliente],
      ['Parte contrária', p.adverso],
      [
        'Data',
        `${dataBr(a.data)}${a.horario ? ` às ${a.horario.slice(0, 5)}` : ''}`,
      ],
      ['Fonte', a.fonte],
      ['Andamento', a.andamento],
      ['Detalhamento', a.detalhamento],
      ['Despacho', a.despacho],
    ]);
    return this.avisos.avisar(a.processoId, quem, titulo, html, user);
  }
}
