/*
 * Anamnese Jurídica (Jurídico › IA, recurso anamnese_ia): guarda e recupera as consultas
 * (campos das abas por referência). Os campos são conferidos por conferirDados (campos.ts).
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
import { conferirExistem } from '../financeiro/conferir';
import { AnamneseEntity } from './anamnese.entity';
import { IaPerguntasService } from 'src/modules/ia-config/ia-perguntas.service';
import {
  ABAS_ANAMNESE,
  SISTEMA_ANAMNESE,
  conferirDados,
  pedidoParaIa,
} from './campos';
import { ConsultarIaDto, SalvarAnamneseDto } from './dto/anamnese.dto';

@Injectable()
export class AnamneseService {
  constructor(
    @InjectRepository(AnamneseEntity)
    private readonly repo: Repository<AnamneseEntity>,
    private readonly ia: IaPerguntasService,
  ) {}

  private get m() {
    return this.repo.manager;
  }

  campos() {
    return ABAS_ANAMNESE;
  }

  async listar() {
    return consultar<{
      id: number;
      referencia: string;
      cliente: string | null;
      processo: string | null;
      atualizadoEm: string;
    }>(
      this.m,
      `SELECT a.id, a.referencia, x.nome AS cliente,
              NULLIF(concat_ws(' · ', p.pasta, p.numero), '') AS processo,
              a.updated_at AS "atualizadoEm"
         FROM jur_anamneses a
         LEFT JOIN pessoas x ON x.id = a.cliente_id
         LEFT JOIN jur_processos p ON p.id = a.processo_id
        WHERE a.deleted_at IS NULL
        ORDER BY a.updated_at DESC
        LIMIT 200`,
    );
  }

  async buscar(id: number) {
    const [a] = await consultar<{
      id: number;
      referencia: string;
      clienteId: number | null;
      cliente: string | null;
      processoId: number | null;
      dados: Record<string, string>;
      resposta: string | null;
      respondidoEm: string | null;
    }>(
      this.m,
      `SELECT a.id, a.referencia, a.cliente_id AS "clienteId", x.nome AS cliente,
              a.processo_id AS "processoId", a.dados, a.resposta,
              a.respondido_em AS "respondidoEm"
         FROM jur_anamneses a
         LEFT JOIN pessoas x ON x.id = a.cliente_id
        WHERE a.id = $1 AND a.deleted_at IS NULL`,
      [id],
    );
    if (!a) throw new NotFoundException('Consulta não encontrada');
    return a;
  }

  /** Confere cliente, processo e campos; devolve o registro para gravar. */
  private async registro(dto: SalvarAnamneseDto) {
    const d = stripProtectedFields(dto) as SalvarAnamneseDto;
    const { dados, erros } = conferirDados(d.dados);
    if (erros.length) throw new BadRequestException(erros);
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
    return {
      referencia: d.referencia.trim(),
      clienteId: d.clienteId ?? null,
      processoId: d.processoId ?? null,
      dados,
    };
  }

  async salvar(dto: SalvarAnamneseDto, user: JwtPayload) {
    const r = await this.repo.insert({
      ...(await this.registro(dto)),
      createdBy: user.sub,
    });
    return this.buscar(r.identifiers[0].id as number);
  }

  async atualizar(id: number, dto: SalvarAnamneseDto) {
    await this.buscar(id);
    await this.repo.update({ id }, await this.registro(dto));
    return this.buscar(id);
  }

  async remover(id: number): Promise<void> {
    await this.buscar(id);
    await this.repo.softDelete({ id });
  }

  // ─── Consulta à IA ──────────────────────────────────────────────────────────

  ias() {
    return this.ia.disponiveis();
  }

  /** Envia o caso à IA escolhida; com anamneseId, guarda a resposta na consulta salva. */
  async consultar(dto: ConsultarIaDto) {
    const d = stripProtectedFields(dto) as ConsultarIaDto;
    const { dados, erros } = conferirDados(d.dados);
    if (erros.length) throw new BadRequestException(erros);
    if (d.anamneseId) await this.buscar(d.anamneseId);
    const [c] = d.clienteId
      ? await consultar<{ nome: string }>(
          this.m,
          'SELECT nome FROM pessoas WHERE id = $1 AND deleted_at IS NULL',
          [d.clienteId],
        )
      : [];
    if (d.clienteId && !c)
      throw new NotFoundException('Cliente não encontrado');
    const resposta = await this.ia.perguntar(
      d.provedor,
      SISTEMA_ANAMNESE,
      pedidoParaIa(dados, c?.nome ?? null, d.acao),
    );
    if (d.anamneseId)
      await this.repo.update(
        { id: d.anamneseId },
        { resposta, respondidoEm: new Date() },
      );
    return { provedor: d.provedor, resposta };
  }
}
