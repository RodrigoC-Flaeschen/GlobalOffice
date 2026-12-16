/*
 * PastasAutomaticasService — regras de numeração automática da pasta do processo.
 * Só uma regra é a padrão; é ela que numera as pastas no cadastro de processos.
 */
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { stripProtectedFields } from 'src/common/tenant';
import { PastaAutomaticaEntity } from './pasta-automatica.entity';
import {
  CreatePastaAutomaticaDto,
  UpdatePastaAutomaticaDto,
} from './dto/pasta-automatica.dto';
import { formatarPasta } from './formatar-pasta';

/** Poucas regras por cliente (na prática, uma ou duas). */
const LIMITE_LISTA = 100;

@Injectable()
export class PastasAutomaticasService {
  constructor(
    @InjectRepository(PastaAutomaticaEntity)
    private readonly repo: Repository<PastaAutomaticaEntity>,
  ) {}

  listar(): Promise<PastaAutomaticaEntity[]> {
    return this.repo.find({
      order: { padrao: 'DESC', id: 'ASC' },
      take: LIMITE_LISTA,
    });
  }

  async buscar(id: number): Promise<PastaAutomaticaEntity> {
    const regra = await this.repo.findOne({ where: { id } });
    if (!regra) throw new NotFoundException('Regra de pasta não encontrada');
    return regra;
  }

  criar(dto: CreatePastaAutomaticaDto): Promise<PastaAutomaticaEntity> {
    return this.repo.manager.transaction(async (m) => {
      if (dto.padrao) await this.tirarPadrao(m);
      const repo = m.getRepository(PastaAutomaticaEntity);
      return repo.save(repo.create(stripProtectedFields(dto)));
    });
  }

  async atualizar(
    id: number,
    dto: UpdatePastaAutomaticaDto,
  ): Promise<PastaAutomaticaEntity> {
    const regra = await this.buscar(id);
    return this.repo.manager.transaction(async (m) => {
      if (dto.padrao && !regra.padrao) await this.tirarPadrao(m);
      Object.assign(regra, stripProtectedFields(dto));
      return m.getRepository(PastaAutomaticaEntity).save(regra);
    });
  }

  async remover(id: number): Promise<void> {
    await this.buscar(id);
    await this.repo.softDelete({ id });
  }

  /** Mostra qual será a próxima pasta, sem gastar o número. */
  async previa(): Promise<{ pasta: string | null }> {
    const regra = await this.repo.findOne({ where: { padrao: true } });
    if (!regra) return { pasta: null };
    return {
      pasta: formatarPasta(regra.prefixo, regra.contador + 1, regra.tamanho),
    };
  }

  /**
   * Reserva a próxima pasta da regra padrão (usado ao gravar um processo).
   * O UPDATE soma 1 no próprio banco: dois cadastros ao mesmo tempo nunca
   * recebem o mesmo número. Sem regra padrão devolve null.
   */
  async reservarProxima(manager?: EntityManager): Promise<string | null> {
    type Linha = { prefixo: string; contador: number; tamanho: number };
    const res: unknown = await (manager ?? this.repo.manager).query(
      `UPDATE jur_pastas_automaticas SET contador = contador + 1, updated_at = now()
        WHERE padrao AND deleted_at IS NULL
        RETURNING prefixo, contador, tamanho`,
    );
    // No PostgreSQL o TypeORM devolve [linhas, quantidade] para UPDATE.
    const lista = res as Linha[] | [Linha[], number];
    const regra = (Array.isArray(lista[0]) ? lista[0][0] : lista[0]) as
      | Linha
      | undefined;
    return regra
      ? formatarPasta(regra.prefixo, regra.contador, regra.tamanho)
      : null;
  }

  private async tirarPadrao(m: EntityManager) {
    await m
      .getRepository(PastaAutomaticaEntity)
      .update({ padrao: true }, { padrao: false });
  }
}
