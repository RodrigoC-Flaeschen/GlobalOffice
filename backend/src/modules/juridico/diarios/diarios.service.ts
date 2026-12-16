/*
 * DiariosService — cadastros de apoio dos Diários: destaques e exceções (órgãos e varas),
 * nomes credenciados e a configuração dos robôs de captura.
 * Cada cliente tem o próprio banco: as consultas não filtram por cliente.
 */
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Not, Repository } from 'typeorm';
import { JwtPayload } from 'src/modules/auth/interfaces/jwt-payload.interface';
import { consultar } from '../consultar';
import {
  ConfigDiariosEntity,
  CredenciadoEntity,
  ListaDiariosEntity,
  TipoLista,
} from './diarios.entity';
import { limparChaves } from './regras';
import {
  ConfigDiariosDto,
  CredenciadoDto,
  ItemListaDto,
  UpdateCredenciadoDto,
} from './dto/diarios.dto';

const unico = (e: unknown) => (e as { code?: string }).code === '23505';

@Injectable()
export class DiariosService {
  constructor(
    @InjectRepository(ListaDiariosEntity)
    private readonly listas: Repository<ListaDiariosEntity>,
    @InjectRepository(CredenciadoEntity)
    private readonly credenciados: Repository<CredenciadoEntity>,
    @InjectRepository(ConfigDiariosEntity)
    private readonly config: Repository<ConfigDiariosEntity>,
  ) {}

  // ─── Destaques e exceções ───────────────────────────────────────────────────

  listarItens(tipo: TipoLista) {
    return this.listas.find({
      where: { tipo },
      select: { id: true, tipo: true, texto: true, advogado: true },
      order: { texto: 'ASC', id: 'ASC' },
    });
  }

  private async item(tipo: TipoLista, id: number) {
    const i = await this.listas.findOne({ where: { id, tipo } });
    if (!i) throw new NotFoundException('Item não encontrado');
    return i;
  }

  async gravarItem(tipo: TipoLista, dto: ItemListaDto, id?: number) {
    const atual = id ? await this.item(tipo, id) : this.listas.create({ tipo });
    atual.texto = dto.texto.trim();
    atual.advogado =
      tipo === 'excecao-vara' ? dto.advogado?.trim() || null : null;
    try {
      return await this.listas.save(atual);
    } catch (e) {
      if (unico(e)) throw new ConflictException('Este item já está na lista.');
      throw e;
    }
  }

  async removerItem(tipo: TipoLista, id: number) {
    await this.item(tipo, id);
    await this.listas.softDelete({ id });
  }

  // ─── Nomes credenciados ─────────────────────────────────────────────────────

  listarCredenciados() {
    return consultar<{
      id: number;
      advogadoId: number;
      nome: string;
      oab: string | null;
      email: string | null;
      emailAlternativo: string | null;
      titular: boolean;
      chavesEnvio: string[];
      chavesBloqueio: string[];
    }>(
      this.credenciados.manager,
      `SELECT c.id, c.advogado_id AS "advogadoId", a.nome, a.oab,
              COALESCE(NULLIF(a.email_notif, ''), NULLIF(a.pess_email, ''), NULLIF(a.comm_email, '')) AS email,
              c.email_alternativo AS "emailAlternativo", c.titular,
              c.chaves_envio AS "chavesEnvio", c.chaves_bloqueio AS "chavesBloqueio"
         FROM jur_diarios_credenciados c JOIN advogados a ON a.id = c.advogado_id
        WHERE c.deleted_at IS NULL
        ORDER BY a.nome, c.id`,
    );
  }

  private async credenciado(id: number) {
    const c = await this.credenciados.findOne({ where: { id } });
    if (!c) throw new NotFoundException('Credenciado não encontrado');
    return c;
  }

  async gravarCredenciado(
    dto: CredenciadoDto | UpdateCredenciadoDto,
    id?: number,
  ) {
    const atual = id ? await this.credenciado(id) : this.credenciados.create();
    if (dto.advogadoId !== undefined) {
      const r = await consultar(
        this.credenciados.manager,
        `SELECT 1 FROM advogados WHERE id = $1`,
        [dto.advogadoId],
      );
      if (!r.length) throw new BadRequestException('Advogado inválido.');
      const repetido = await this.credenciados.exists({
        where: { advogadoId: dto.advogadoId, ...(id ? { id: Not(id) } : {}) },
      });
      if (repetido)
        throw new ConflictException('Este advogado já está credenciado.');
      atual.advogadoId = dto.advogadoId;
    }
    if (dto.emailAlternativo !== undefined)
      atual.emailAlternativo = dto.emailAlternativo ?? null;
    if (dto.titular !== undefined) atual.titular = dto.titular;
    if (dto.chavesEnvio !== undefined)
      atual.chavesEnvio = limparChaves(dto.chavesEnvio);
    if (dto.chavesBloqueio !== undefined)
      atual.chavesBloqueio = limparChaves(dto.chavesBloqueio);
    try {
      const salvo = await this.credenciados.save(atual);
      return (await this.listarCredenciados()).find((c) => c.id === salvo.id);
    } catch (e) {
      if (unico(e))
        throw new ConflictException('Este advogado já está credenciado.');
      throw e;
    }
  }

  async removerCredenciado(id: number) {
    await this.credenciado(id);
    await this.credenciados.softDelete({ id });
  }

  // ─── Configuração dos robôs ─────────────────────────────────────────────────

  /** Configuração atual (ou a padrão, se nunca foi gravada). */
  async lerConfig() {
    const c = await this.config.findOne({ where: { id: 1 } });
    return (
      c ?? {
        id: 1,
        cadastrarProcessos: true,
        capturaDatajud: true,
        capturaDjen: true,
        chaveBuscaDjen: 'advogado' as const,
        iaPrazos: false,
        updatedBy: null,
        updatedAt: null,
      }
    );
  }

  async gravarConfig(dto: ConfigDiariosDto, user: JwtPayload) {
    await this.config.save(
      this.config.create({ ...dto, id: 1, updatedBy: user.sub }),
    );
    return this.lerConfig();
  }
}
