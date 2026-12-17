import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, IsNull, Not, Repository } from 'typeorm';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { hasFullAccess } from '../auth/full-access';
import { UsersService } from '../users/users.service';
import { UserEntity } from '../users/entities/user.entity';
import { EventosEntity } from '../administrativo/entities/eventos.entity';
import {
  PontoAbonoEntity,
  PontoConfigEntity,
  PontoGradeEntity,
  PontoRegistroEntity,
} from './ponto.entity';
import {
  AbonoDto,
  AlterarBatidaDto,
  ConfigPontoDto,
  GradeDto,
  IncluirBatidaDto,
  PeriodoPontoDto,
  RegistrarPontoDto,
} from './dto';
import {
  FUSO,
  Grade,
  datasDoPeriodo,
  decidirBatida,
  ehFeriado,
  errosGrade,
  foraDaGrade,
  foraDoLocal,
  montarDia,
  noHorarioDeBrasilia,
} from './regras-ponto';

const MAX_DIAS = 62;
/** Tela que dá ao gestor acesso às batidas de todos (ajustar, autorizar, abonar). */
const TELA_GESTOR = 'ponto-ajustes';

@Injectable()
export class PontoService {
  constructor(
    @InjectRepository(PontoGradeEntity)
    private readonly grades: Repository<PontoGradeEntity>,
    @InjectRepository(PontoConfigEntity)
    private readonly configs: Repository<PontoConfigEntity>,
    @InjectRepository(PontoRegistroEntity)
    private readonly registros: Repository<PontoRegistroEntity>,
    @InjectRepository(PontoAbonoEntity)
    private readonly abonos: Repository<PontoAbonoEntity>,
    @InjectRepository(UserEntity)
    private readonly users: Repository<UserEntity>,
    @InjectRepository(EventosEntity)
    private readonly eventos: Repository<EventosEntity>,
    private readonly usersService: UsersService,
    private readonly dataSource: DataSource,
  ) {}

  // ─── Grades ──────────────────────────────────────────────────────────────

  async listarGrades() {
    const [grades, uso] = await Promise.all([
      this.grades.find({ order: { titulo: 'ASC' } }),
      this.dataSource.query<{ titulo: string; usuarios: number }[]>(
        `SELECT grade_horario AS titulo, count(*)::int AS usuarios FROM users
          WHERE grade_horario IS NOT NULL AND deleted_at IS NULL GROUP BY grade_horario`,
      ),
    ]);
    return grades.map((g) => ({
      ...g,
      usuarios: uso.find((u) => u.titulo === g.titulo)?.usuarios ?? 0,
    }));
  }

  async gravarGrade(id: number | null, dto: GradeDto) {
    const titulo = dto.titulo.trim();
    const turnos = Array.from({ length: 3 }, (_, i) => ({
      entrada: dto.turnos[i]?.entrada || null,
      saida: dto.turnos[i]?.saida || null,
    }));
    const grade: Grade = { ...dto, turnos };
    const erros = errosGrade(grade);
    if (erros.length) throw new BadRequestException(erros.join(' '));

    const mesmoTitulo = await this.grades.findOne({
      where: { titulo, ...(id ? { id: Not(id) } : {}) },
    });
    if (mesmoTitulo)
      throw new ConflictException('Já existe uma grade com este título.');

    return this.dataSource.transaction(async (m) => {
      const repo = m.getRepository(PontoGradeEntity);
      const atual = id ? await repo.findOne({ where: { id } }) : repo.create();
      if (!atual) throw new NotFoundException('Grade não encontrada');
      const tituloAntigo = atual.titulo;
      Object.assign(atual, {
        titulo,
        turnos,
        toleranciaMin: dto.toleranciaMin,
        extraSabado: dto.extraSabado,
        extraDomingo: dto.extraDomingo,
        extraFeriado: dto.extraFeriado,
      });
      const salva = await repo.save(atual);
      // O usuário guarda o título da grade: renomear leva junto.
      if (tituloAntigo && tituloAntigo !== titulo) {
        await m.query(
          `UPDATE users SET grade_horario = $1 WHERE grade_horario = $2`,
          [titulo, tituloAntigo],
        );
      }
      return salva;
    });
  }

  async excluirGrade(id: number) {
    const grade = await this.grades.findOne({ where: { id } });
    if (!grade) throw new NotFoundException('Grade não encontrada');
    const emUso = await this.users.count({
      where: { gradeHorario: grade.titulo },
    });
    if (emUso > 0) {
      throw new ConflictException(
        `A grade está em uso por ${emUso} usuário${emUso > 1 ? 's' : ''}. Troque a grade deles antes de excluir.`,
      );
    }
    await this.grades.delete(id);
  }

  // ─── Configuração ────────────────────────────────────────────────────────

  async config(): Promise<PontoConfigEntity> {
    return (
      (await this.configs.findOne({ where: { id: 1 } })) ??
      this.configs.create({
        id: 1,
        latitude: null,
        longitude: null,
        raioMetros: 200,
        regraFora: 'permite',
      })
    );
  }

  async gravarConfig(dto: ConfigPontoDto) {
    if ((dto.latitude === null) !== (dto.longitude === null)) {
      throw new BadRequestException(
        'Informe a latitude e a longitude, ou deixe as duas em branco.',
      );
    }
    const atual = await this.config();
    Object.assign(atual, dto);
    return this.configs.save(atual);
  }

  // ─── Registrar ponto (botão do topo) ─────────────────────────────────────

  async registrar(user: JwtPayload, dto: RegistrarPontoDto) {
    const agora = new Date();
    const local = noHorarioDeBrasilia(agora);
    const [grade, feriados, config] = await Promise.all([
      this.gradeDoUsuario(user.sub),
      this.diasDeFeriado(),
      this.config(),
    ]);
    const decisao = decidirBatida(
      config.regraFora,
      foraDaGrade(
        grade,
        local.hora,
        local.diaSemana,
        ehFeriado(local.data, feriados),
      ),
      foraDoLocal(config, dto.latitude, dto.longitude),
    );
    if (decisao.bloqueada) {
      throw new BadRequestException(
        `Ponto não registrado: ${decisao.motivos.join(' e ').toLowerCase()}. Fale com o seu gestor.`,
      );
    }
    const salvo = await this.registros.save(
      this.registros.create({
        userId: user.sub,
        dataHora: agora,
        latitude: dto.latitude ?? null,
        longitude: dto.longitude ?? null,
        origem: 'batida',
        situacao: decisao.situacao,
        motivo: decisao.motivos.join('; ') || null,
      }),
    );
    return {
      id: salvo.id,
      data: local.data,
      hora: local.hora,
      situacao: salvo.situacao,
      avisos: decisao.motivos,
    };
  }

  /** Batidas de hoje de quem está logado (janela do botão "Registrar ponto"). */
  async hoje(user: JwtPayload) {
    const { data } = noHorarioDeBrasilia(new Date());
    const [grade, lista] = await Promise.all([
      this.users.findOne({
        where: { id: user.sub },
        select: { id: true, gradeHorario: true },
      }),
      this.consultarRegistros(user.sub, data, data),
    ]);
    return { data, grade: grade?.gradeHorario ?? null, batidas: lista };
  }

  // ─── Consulta e ajustes ──────────────────────────────────────────────────

  async listarRegistros(user: JwtPayload, filtro: PeriodoPontoDto) {
    this.conferirPeriodo(filtro.de, filtro.ate);
    const userId = await this.alvo(user, filtro.userId);
    return this.consultarRegistros(
      userId,
      filtro.de,
      filtro.ate,
      filtro.situacao,
    );
  }

  /** Batidas esperando autorização (de todos), para o gestor. */
  async pendentes(user: JwtPayload) {
    await this.exigirGestor(user);
    return this.dataSource.query<Record<string, unknown>[]>(
      `SELECT r.id, r.user_id AS "userId", u.nome AS usuario, r.data_hora AS "dataHora", r.motivo,
              r.latitude, r.longitude
         FROM ponto_registros r JOIN users u ON u.id = r.user_id
        WHERE r.deleted_at IS NULL AND r.situacao = 'pendente'
        ORDER BY r.data_hora`,
    );
  }

  async incluirBatida(user: JwtPayload, dto: IncluirBatidaDto) {
    await this.exigirUsuario(dto.userId);
    return this.registros.save(
      this.registros.create({
        userId: dto.userId,
        dataHora: new Date(dto.dataHora),
        origem: 'ajuste',
        situacao: 'valida',
        motivo: dto.motivo.trim(),
        alteradoPor: user.sub,
      }),
    );
  }

  async alterarBatida(user: JwtPayload, id: number, dto: AlterarBatidaDto) {
    const r = await this.batida(id);
    Object.assign(r, {
      dataHora: new Date(dto.dataHora),
      origem: 'ajuste',
      motivo: dto.motivo.trim(),
      alteradoPor: user.sub,
    });
    return this.registros.save(r);
  }

  async decidirPendente(
    user: JwtPayload,
    id: number,
    situacao: 'valida' | 'recusada',
  ) {
    const r = await this.batida(id);
    r.situacao = situacao;
    r.alteradoPor = user.sub;
    return this.registros.save(r);
  }

  async excluirBatida(id: number) {
    const r = await this.batida(id);
    await this.registros.softDelete(r.id);
  }

  async abonar(user: JwtPayload, dto: AbonoDto) {
    await this.exigirUsuario(dto.userId);
    const existe = await this.abonos.findOne({
      where: { userId: dto.userId, data: dto.data, turno: dto.turno },
    });
    if (existe)
      throw new ConflictException('Este turno já está abonado neste dia.');
    return this.abonos.save(
      this.abonos.create({
        userId: dto.userId,
        data: dto.data,
        turno: dto.turno,
        tipoAbono: dto.tipoAbono.trim(),
        observacao: dto.observacao?.trim() || null,
        createdBy: user.sub,
      }),
    );
  }

  async excluirAbono(id: number) {
    const r = await this.abonos.delete(id);
    if (!r.affected) throw new NotFoundException('Abono não encontrado');
  }

  /** Folha de ponto: um dia por linha, com batidas válidas, abonos, previsto e saldo. */
  async folha(user: JwtPayload, filtro: PeriodoPontoDto) {
    this.conferirPeriodo(filtro.de, filtro.ate);
    const userId = await this.alvo(user, filtro.userId);
    const usuario = await this.users.findOne({
      where: { id: userId },
      select: { id: true, nome: true, gradeHorario: true },
    });
    if (!usuario) throw new NotFoundException('Usuário não encontrado');
    const [grade, feriados, batidas, abonos] = await Promise.all([
      this.gradeDoUsuario(userId),
      this.diasDeFeriado(),
      this.consultarRegistros(userId, filtro.de, filtro.ate, 'valida'),
      this.dataSource.query<
        {
          id: number;
          data: string;
          turno: number;
          tipoAbono: string;
          observacao: string | null;
        }[]
      >(
        `SELECT id, to_char(data, 'YYYY-MM-DD') AS data, turno, tipo_abono AS "tipoAbono", observacao
           FROM ponto_abonos WHERE user_id = $1 AND data BETWEEN $2 AND $3 ORDER BY data, turno`,
        [userId, filtro.de, filtro.ate],
      ),
    ]);
    const dias = datasDoPeriodo(filtro.de, filtro.ate).map((data) => ({
      ...montarDia(
        data,
        batidas.filter((b) => b.data === data).map((b) => b.hora),
        grade,
        ehFeriado(data, feriados),
        abonos.filter((a) => a.data === data),
      ),
      abonos: abonos.filter((a) => a.data === data),
    }));
    const soma = (campo: 'trabalhado' | 'abonado' | 'previsto' | 'saldo') =>
      dias.reduce((s, d) => s + d[campo], 0);
    return {
      usuario: {
        id: usuario.id,
        nome: usuario.nome,
        grade: usuario.gradeHorario,
      },
      gradeConfigurada: !!grade,
      dias,
      totais: {
        trabalhado: soma('trabalhado'),
        abonado: soma('abonado'),
        previsto: soma('previsto'),
        saldo: soma('saldo'),
      },
    };
  }

  /** Quem pode ver e ajustar o ponto de todos (o gestor). */
  async podeVerTodos(user: JwtPayload): Promise<boolean> {
    if (hasFullAccess(user)) return true;
    if (!user.perfilId) return false;
    return this.usersService.checkPermission(
      user.perfilId,
      TELA_GESTOR,
      'view',
    );
  }

  // ─── Apoio ───────────────────────────────────────────────────────────────

  private async consultarRegistros(
    userId: string,
    de: string,
    ate: string,
    situacao?: string,
  ) {
    const rows: {
      id: number;
      dataHora: Date;
      latitude: string | null;
      longitude: string | null;
      origem: string;
      situacao: string;
      motivo: string | null;
      alteradoPor: string | null;
    }[] = await this.dataSource.query(
      `SELECT r.id, r.data_hora AS "dataHora", r.latitude, r.longitude, r.origem, r.situacao, r.motivo,
              a.nome AS "alteradoPor"
         FROM ponto_registros r LEFT JOIN users a ON a.id = r.alterado_por
        WHERE r.user_id = $1 AND r.deleted_at IS NULL
          AND r.data_hora >= ($2::date)::timestamp AT TIME ZONE '${FUSO}'
          AND r.data_hora < ($3::date + 1)::timestamp AT TIME ZONE '${FUSO}'
          ${situacao ? 'AND r.situacao = $4' : ''}
        ORDER BY r.data_hora`,
      situacao ? [userId, de, ate, situacao] : [userId, de, ate],
    );
    return rows.map((r) => {
      const local = noHorarioDeBrasilia(new Date(r.dataHora));
      return {
        ...r,
        latitude: r.latitude === null ? null : Number(r.latitude),
        longitude: r.longitude === null ? null : Number(r.longitude),
        data: local.data,
        hora: local.hora,
      };
    });
  }

  private async gradeDoUsuario(userId: string): Promise<Grade | null> {
    const u = await this.users.findOne({
      where: { id: userId },
      select: { id: true, gradeHorario: true },
    });
    if (!u?.gradeHorario) return null;
    return this.grades.findOne({ where: { titulo: u.gradeHorario } });
  }

  private async diasDeFeriado(): Promise<Set<string>> {
    const lista = await this.eventos.find({
      where: { dia: Not(IsNull()) },
      select: { id: true, dia: true },
    });
    return new Set(lista.map((e) => (e.dia ?? '').trim()));
  }

  /** Usuário cujo ponto será consultado: o próprio, ou outro se for gestor. */
  private async alvo(user: JwtPayload, userId?: string): Promise<string> {
    if (!userId || userId === user.sub) return user.sub;
    await this.exigirGestor(user);
    await this.exigirUsuario(userId);
    return userId;
  }

  private async exigirGestor(user: JwtPayload) {
    if (!(await this.podeVerTodos(user))) {
      throw new ForbiddenException('Você só pode ver o seu próprio ponto.');
    }
  }

  private async exigirUsuario(id: string) {
    const existe = await this.users.exists({ where: { id } });
    if (!existe) throw new NotFoundException('Usuário não encontrado');
  }

  private async batida(id: number) {
    const r = await this.registros.findOne({ where: { id } });
    if (!r) throw new NotFoundException('Batida não encontrada');
    return r;
  }

  private conferirPeriodo(de: string, ate: string) {
    if (ate < de)
      throw new BadRequestException('A data final é anterior à inicial.');
    if (datasDoPeriodo(de, ate).length > MAX_DIAS) {
      throw new BadRequestException(
        `Escolha um período de até ${MAX_DIAS} dias.`,
      );
    }
  }
}
