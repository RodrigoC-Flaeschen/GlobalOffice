/*
 * Tarefas vinculadas: texto que, ao aparecer numa publicação (menu Diários) ou num
 * andamento (menu Processual), cria as tarefas de um fluxo do Administrativo.
 * A coluna origem é a "Fonte" da regra (publicações ou andamentos). As duas telas
 * (Diários e Processual) mostram e gravam regras das duas fontes; a fonte padrão de
 * cada tela é a do seu menu. Cada cliente tem o próprio banco.
 */
import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtPayload } from 'src/modules/auth/interfaces/jwt-payload.interface';
import { tenantIdOf } from 'src/common/tenant/tenant-scope';
import { AdministrativoService } from 'src/modules/administrativo/administrativo.service';
import { TenantModulesService } from 'src/modules/tenant-modules/tenant-modules.service';
import { consultar } from '../consultar';
import { TarefaVinculadaDto } from './dto/participantes.dto';
import { OrigemTarefa, TarefaVinculadaEntity } from './participantes.entity';
import { textoCombina } from './regras';

const unico = (e: unknown) => (e as { code?: string })?.code === '23505';

export interface LinhaTarefaVinculada {
  id: number;
  texto: string;
  fluxoId: number;
  fluxo: string | null;
  pesquisa: TarefaVinculadaEntity['pesquisa'];
  origem: OrigemTarefa;
}

/** Onde a regra combinou: o processo e o motivo que vai na tarefa. */
export interface OndeDisparou {
  processoId: number | null;
  /** Ex.: "publicação de 16/12/2026" ou "andamento de 16/12/2026". */
  descricao: string;
}

@Injectable()
export class TarefasVinculadasService {
  private readonly log = new Logger(TarefasVinculadasService.name);

  constructor(
    @InjectRepository(TarefaVinculadaEntity)
    private readonly repo: Repository<TarefaVinculadaEntity>,
    private readonly administrativo: AdministrativoService,
    private readonly modulos: TenantModulesService,
  ) {}

  /** Regras das duas fontes (publicações e andamentos). */
  listar() {
    return consultar<LinhaTarefaVinculada>(
      this.repo.manager,
      `SELECT t.id, t.texto, t.fluxo_id AS "fluxoId", f.titulo AS fluxo, t.pesquisa, t.origem
         FROM jur_tarefas_vinculadas t LEFT JOIN fluxos_tarefas f ON f.id = t.fluxo_id
        WHERE t.deleted_at IS NULL
        ORDER BY t.texto, t.id`,
    );
  }

  /** Fluxos de tarefas do Administrativo, para a escolha na tela. */
  fluxos() {
    return consultar<{ id: number; titulo: string | null }>(
      this.repo.manager,
      `SELECT id, titulo FROM fluxos_tarefas ORDER BY titulo, id`,
    );
  }

  private async item(id: number) {
    const t = await this.repo.findOne({ where: { id } });
    if (!t) throw new NotFoundException('Tarefa vinculada não encontrada');
    return t;
  }

  /** `padrao` é a fonte da tela que gravou, usada quando a requisição não traz a fonte. */
  async gravar(
    padrao: OrigemTarefa,
    dto: TarefaVinculadaDto,
    user: JwtPayload,
    id?: number,
  ) {
    const atual = id
      ? await this.item(id)
      : this.repo.create({ createdBy: user.sub });
    atual.origem = dto.origem ?? (id ? atual.origem : padrao);
    const fluxo = await consultar(
      this.repo.manager,
      `SELECT 1 FROM fluxos_tarefas WHERE id = $1`,
      [dto.fluxoId],
    );
    if (!fluxo.length)
      throw new BadRequestException('Fluxo de tarefas inválido.');
    atual.texto = dto.texto.trim();
    atual.fluxoId = dto.fluxoId;
    atual.pesquisa = dto.pesquisa;
    try {
      const salvo = await this.repo.save(atual);
      return (await this.listar()).find((t) => t.id === salvo.id);
    } catch (e) {
      if (unico(e))
        throw new ConflictException(
          'Este texto já dispara este fluxo de tarefas.',
        );
      throw e;
    }
  }

  async remover(id: number) {
    await this.item(id);
    await this.repo.softDelete({ id });
  }

  /**
   * Procura as regras da fonte que combinam com o texto e cria as tarefas de cada fluxo.
   * Só cria se o cliente tiver o Administrativo (onde as tarefas ficam). Uma falha aqui
   * não impede a gravação da publicação ou do andamento.
   */
  async disparar(
    origem: OrigemTarefa,
    conteudo: string,
    onde: OndeDisparou,
    user: JwtPayload,
  ): Promise<{ fluxo: string | null; tarefas: number }[]> {
    try {
      const regras = (await this.listar()).filter(
        (r) =>
          r.origem === origem && textoCombina(conteudo, r.texto, r.pesquisa),
      );
      if (!regras.length) return [];
      if (
        !user.isMasterTenant &&
        !(await this.modulos.tenantHasModule(
          tenantIdOf(user),
          'administrativo',
        ))
      )
        return [];
      const [p] = onde.processoId
        ? await consultar<{
            pasta: string | null;
            numero: string | null;
            cliente: string | null;
          }>(
            this.repo.manager,
            `SELECT p.pasta, p.numero,
                    (SELECT pe.nome FROM jur_processo_partes x JOIN pessoas pe ON pe.id = x.pessoa_id
                      WHERE x.processo_id = p.id AND x.polo = 'cliente' AND x.principal) AS cliente
               FROM jur_processos p WHERE p.id = $1`,
            [onde.processoId],
          )
        : [];
      const hoje = new Date().toLocaleDateString('sv-SE', {
        timeZone: 'America/Sao_Paulo',
      });
      const feitos: { fluxo: string | null; tarefas: number }[] = [];
      for (const r of regras) {
        const tarefas = await this.administrativo.gerarTarefasDoFluxo(
          r.fluxoId,
          {
            hoje,
            clienteNome: p?.cliente ?? null,
            numeroRegistro: p ? (p.pasta ?? p.numero) : null,
            atividade: `Gerada pela tarefa vinculada "${r.texto}" (${onde.descricao}).`,
          },
          user,
        );
        feitos.push({ fluxo: r.fluxo, tarefas });
      }
      return feitos;
    } catch (e) {
      this.log.error(`Falha ao disparar tarefas vinculadas: ${String(e)}`);
      return [];
    }
  }
}
