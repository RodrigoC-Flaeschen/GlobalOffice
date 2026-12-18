/*
 * AdministrativoService — CRUD para todos os 11 recursos do módulo Administrativo.
 * Cada cliente tem o próprio banco: as consultas não precisam filtrar por cliente.
 * Exceção: eventos com global = true são o catálogo de feriados nacionais,
 * visível para todos e editável apenas pela Qualidata.
 *
 * Nota: o cast explícito `as Entity` nos métodos create() é necessário pois
 * o spread de `body: any` faz o TypeScript resolver o overload de array do
 * `repo.create()`. O cast garante que o retorno é sempre a entidade singular.
 */
import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, ILike } from 'typeorm';
import { Cron } from '@nestjs/schedule';
import * as nodemailer from 'nodemailer';
import { smtpTls } from 'src/modules/smtp/smtp-tls';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { SmtpConfigEntity } from '../smtp/entities/smtp-config.entity';
import { PessoaEntity } from '../pessoas/entities/pessoa.entity';
import { PessoaDocumentoEntity } from '../pessoas/entities/pessoa-documento.entity';
import { UserEntity } from '../users/entities/user.entity';
import { WhatsappConfigService } from '../whatsapp-config/whatsapp-config.service';
import { TenantContext, TenantDatabaseService, stripProtectedFields } from 'src/common/tenant';

import { AgendasAtendimentoEntity } from './entities/agendas-atendimento.entity';
import { AgendaGeralEntity } from './entities/agenda-geral.entity';
import { EventosEntity } from './entities/eventos.entity';
import { AtendimentosEntity } from './entities/atendimentos.entity';
import { BancoHorasEntity } from './entities/banco-horas.entity';
import { CronometrosEntity } from './entities/cronometros.entity';
import { TarefasEntity } from './entities/tarefas.entity';
import { FluxosTarefasEntity } from './entities/fluxos-tarefas.entity';
import { tarefasDoFluxo, type ContextoFluxo } from './fluxo-tarefas';
import { DocumentosDigitalizadosEntity } from './entities/documentos-digitalizados.entity';
import { DocumentosTemplatesEntity } from './entities/documentos-templates.entity';
import { DocumentosRegistradosEntity } from './entities/documentos-registrados.entity';
import { ConfiguracoesFolhaEntity } from './entities/configuracoes-folha.entity';
import { TarefasOcorrenciasEntity } from './entities/tarefas-ocorrencias.entity';
import { TarefasDocumentosEntity } from './entities/tarefas-documentos.entity';
import { comLinkConferido } from './zoom/zoom-regras';

@Injectable()
export class AdministrativoService {
  constructor(
    @InjectRepository(AgendasAtendimentoEntity)
    private readonly agendasAtendimentoRepo: Repository<AgendasAtendimentoEntity>,

    @InjectRepository(AgendaGeralEntity)
    private readonly agendaGeralRepo: Repository<AgendaGeralEntity>,

    @InjectRepository(EventosEntity)
    private readonly eventosRepo: Repository<EventosEntity>,

    @InjectRepository(AtendimentosEntity)
    private readonly atendimentosRepo: Repository<AtendimentosEntity>,

    @InjectRepository(BancoHorasEntity)
    private readonly bancoHorasRepo: Repository<BancoHorasEntity>,

    @InjectRepository(CronometrosEntity)
    private readonly cronometrosRepo: Repository<CronometrosEntity>,

    @InjectRepository(TarefasEntity)
    private readonly tarefasRepo: Repository<TarefasEntity>,

    @InjectRepository(FluxosTarefasEntity)
    private readonly fluxosTarefasRepo: Repository<FluxosTarefasEntity>,

    @InjectRepository(DocumentosDigitalizadosEntity)
    private readonly docDigitalizadosRepo: Repository<DocumentosDigitalizadosEntity>,

    @InjectRepository(DocumentosTemplatesEntity)
    private readonly docTemplatesRepo: Repository<DocumentosTemplatesEntity>,

    @InjectRepository(DocumentosRegistradosEntity)
    private readonly docRegistradosRepo: Repository<DocumentosRegistradosEntity>,

    @InjectRepository(ConfiguracoesFolhaEntity)
    private readonly confFolhaRepo: Repository<ConfiguracoesFolhaEntity>,

    @InjectRepository(TarefasOcorrenciasEntity)
    private readonly tarefasOcorrenciasRepo: Repository<TarefasOcorrenciasEntity>,

    @InjectRepository(TarefasDocumentosEntity)
    private readonly tarefasDocumentosRepo: Repository<TarefasDocumentosEntity>,

    @InjectRepository(SmtpConfigEntity)
    private readonly smtpRepo: Repository<SmtpConfigEntity>,

    @InjectRepository(PessoaEntity)
    private readonly pessoaRepo: Repository<PessoaEntity>,

    @InjectRepository(PessoaDocumentoEntity)
    private readonly pessoaDocRepo: Repository<PessoaDocumentoEntity>,

    @InjectRepository(UserEntity)
    private readonly userRepo: Repository<UserEntity>,

    private readonly whatsappService: WhatsappConfigService,

    private readonly tenantDatabases: TenantDatabaseService,
  ) {}

  /** SMTP do cliente; se não houver, usa o SMTP da Qualidata (banco central). */
  private async findSmtp(user: JwtPayload): Promise<SmtpConfigEntity | null> {
    const umRegistro = { where: {}, order: { id: 'ASC' as const } };
    const own = await this.smtpRepo.findOne(umRegistro);
    if (own?.host || user.isMasterTenant) return own;
    return (await TenantContext.runCentral(() => this.smtpRepo.findOne(umRegistro))) ?? own;
  }

  /**
   * Eventos: catálogo com itens globais (global = true, feriados administrados pela
   * Qualidata) e itens do próprio cliente. A Qualidata mexe só nos globais; o cliente,
   * só nos dele.
   */
  private eventoWhere(user: JwtPayload): { global: boolean } {
    return { global: !!user.isMasterTenant };
  }

  // ─── Agendas de Atendimento ────────────────────────────────────────────────

  async findAllAgendasAtendimento(): Promise<AgendasAtendimentoEntity[]> {
    return this.agendasAtendimentoRepo.find({
      where: {},
      order: { createdAt: 'DESC' },
    });
  }

  async findOneAgendaAtendimento(id: number): Promise<AgendasAtendimentoEntity> {
    const record = await this.agendasAtendimentoRepo.findOne({ where: { id } });
    if (!record) throw new NotFoundException('Agenda de atendimento não encontrada');
    return record;
  }

  async createAgendaAtendimento(body: any): Promise<AgendasAtendimentoEntity> {
    const record = this.agendasAtendimentoRepo.create({
      ...stripProtectedFields(comLinkConferido(body)),
    } as AgendasAtendimentoEntity);
    return this.agendasAtendimentoRepo.save(record);
  }

  async updateAgendaAtendimento(id: number, body: any): Promise<AgendasAtendimentoEntity> {
    const record = await this.findOneAgendaAtendimento(id);
    Object.assign(record, stripProtectedFields(comLinkConferido(body)));
    return this.agendasAtendimentoRepo.save(record);
  }

  async removeAgendaAtendimento(id: number): Promise<void> {
    const record = await this.findOneAgendaAtendimento(id);
    await this.agendasAtendimentoRepo.delete({ id: record.id });
  }

  async sendEmailAgendaAtendimento(
    id: number,
    user: JwtPayload,
    body: { destinatario?: string },
  ): Promise<{ success: boolean; message: string }> {
    const agenda = await this.findOneAgendaAtendimento(id);

    // Busca o email do destinatário: prioriza o campo fornecido, depois busca na tabela de pessoas
    let destinatario = body.destinatario?.trim() || null;
    if (!destinatario && agenda.clienteNome) {
      const pessoa = await this.pessoaRepo.findOne({
        where: { nome: ILike(`%${agenda.clienteNome}%`) },
        select: ['email'],
      });
      destinatario = (pessoa as any)?.email || null;
    }
    if (!destinatario) {
      throw new BadRequestException(
        `Nenhum e-mail encontrado para o cliente "${agenda.clienteNome}". Verifique o cadastro do cliente.`,
      );
    }

    // Busca configuração SMTP: primeiro do tenant, depois do master (Qualidata) como fallback
    const smtp = await this.findSmtp(user);
    if (!smtp || !smtp.host) {
      throw new BadRequestException(
        'Nenhuma configuração SMTP encontrada. Configure o SMTP em "Config. de SMTP" antes de enviar e-mails.',
      );
    }

    // Busca o email do usuário logado para usar como remetente visível
    const loggedUser = await this.userRepo.findOne({
      where: { id: user.sub },
      select: ['nome', 'email'],
    });
    const userEmail = loggedUser?.email || smtp.remetente;
    const userName = loggedUser?.nome || smtp.nomePadrao || 'Global Office';

    // Formata a data para exibição
    const fmtData = (v: string | Date | null): string => {
      if (!v) return '—';
      const s = typeof v === 'string' ? v : v.toISOString();
      const iso = s.includes('T') ? s.split('T')[0] : s;
      const [y, m, d] = iso.split('-');
      return y && m && d ? `${d}/${m}/${y}` : iso;
    };

    const transporter = nodemailer.createTransport({
      host: smtp.host,
      port: Number(smtp.porta) || 587,
      secure: Number(smtp.porta) === 465,
      auth: smtp.usuario ? { user: smtp.usuario, pass: smtp.senha } : undefined,
      tls: smtpTls(smtp),
      // Sem criptografia o envio é recusado (impede que alguém no caminho tire o STARTTLS).
      requireTLS: Number(smtp.porta || 587) !== 465,
      connectionTimeout: 15000,
      greetingTimeout: 10000,
    });

    const emailHtml = `
      <div style="font-family: Arial, sans-serif; max-width: 640px; margin: 0 auto; color: #374151;">
        <div style="background: linear-gradient(135deg, #0d1f3d 0%, #1a3a6e 100%); padding: 28px 32px; text-align: center; border-radius: 8px 8px 0 0;">
          <h1 style="color: white; margin: 0; font-size: 24px; letter-spacing: 1px;">Global Office</h1>
          <p style="color: #94a3b8; margin: 6px 0 0; font-size: 13px;">Confirmação de Atendimento</p>
        </div>
        <div style="background: #f9fafb; padding: 32px; border: 1px solid #e5e7eb; border-top: none;">
          <p style="font-size: 15px; margin: 0 0 20px;">Olá, <strong>${agenda.clienteNome || 'Cliente'}</strong>!</p>
          <p style="font-size: 14px; color: #6b7280; margin: 0 0 24px;">
            Segue abaixo a confirmação do seu atendimento agendado:
          </p>
          <table style="width: 100%; border-collapse: collapse; background: white; border-radius: 8px; overflow: hidden; box-shadow: 0 1px 3px rgba(0,0,0,0.08);">
            <tr style="background: #f1f5f9;">
              <td style="padding: 10px 16px; color: #6b7280; font-size: 13px; width: 40%; font-weight: 600; border-bottom: 1px solid #e5e7eb;">Data</td>
              <td style="padding: 10px 16px; color: #111827; font-size: 13px; border-bottom: 1px solid #e5e7eb;">${fmtData(agenda.data)}</td>
            </tr>
            <tr>
              <td style="padding: 10px 16px; color: #6b7280; font-size: 13px; font-weight: 600; border-bottom: 1px solid #e5e7eb;">Horário</td>
              <td style="padding: 10px 16px; color: #111827; font-size: 13px; border-bottom: 1px solid #e5e7eb;">${agenda.horaInicio || '—'} ${agenda.horaFim ? '— ' + agenda.horaFim : ''}</td>
            </tr>
            <tr style="background: #f1f5f9;">
              <td style="padding: 10px 16px; color: #6b7280; font-size: 13px; font-weight: 600; border-bottom: 1px solid #e5e7eb;">Tipo de Atendimento</td>
              <td style="padding: 10px 16px; color: #111827; font-size: 13px; border-bottom: 1px solid #e5e7eb;">${agenda.tipoAtendimento || '—'}</td>
            </tr>
            <tr>
              <td style="padding: 10px 16px; color: #6b7280; font-size: 13px; font-weight: 600; border-bottom: 1px solid #e5e7eb;">Assunto</td>
              <td style="padding: 10px 16px; color: #111827; font-size: 13px; border-bottom: 1px solid #e5e7eb;">${agenda.assunto || '—'}</td>
            </tr>
            <tr style="background: #f1f5f9;">
              <td style="padding: 10px 16px; color: #6b7280; font-size: 13px; font-weight: 600; border-bottom: 1px solid #e5e7eb;">Modalidade</td>
              <td style="padding: 10px 16px; color: #111827; font-size: 13px; border-bottom: 1px solid #e5e7eb;">${agenda.opcao || '—'}</td>
            </tr>
            ${agenda.escritorio ? `
            <tr>
              <td style="padding: 10px 16px; color: #6b7280; font-size: 13px; font-weight: 600; border-bottom: 1px solid #e5e7eb;">Escritório</td>
              <td style="padding: 10px 16px; color: #111827; font-size: 13px; border-bottom: 1px solid #e5e7eb;">${agenda.escritorio}</td>
            </tr>` : ''}
            <tr ${!agenda.escritorio ? '' : 'style="background: #f1f5f9;"'}>
              <td style="padding: 10px 16px; color: #6b7280; font-size: 13px; font-weight: 600;">Responsável</td>
              <td style="padding: 10px 16px; color: #111827; font-size: 13px;">${agenda.executor || '—'}</td>
            </tr>
          </table>
          ${agenda.detalhamento ? `
          <div style="margin-top: 20px; background: white; border-radius: 8px; padding: 16px; border: 1px solid #e5e7eb;">
            <p style="margin: 0 0 8px; color: #6b7280; font-size: 12px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px;">Detalhamento</p>
            <p style="margin: 0; color: #374151; font-size: 13px; line-height: 1.6;">${agenda.detalhamento}</p>
          </div>` : ''}
          <p style="margin-top: 24px; font-size: 13px; color: #6b7280;">
            Em caso de dúvidas, entre em contato conosco respondendo este e-mail.
          </p>
        </div>
        <div style="background: #f1f5f9; padding: 16px 32px; text-align: center; border-radius: 0 0 8px 8px; border: 1px solid #e5e7eb; border-top: none;">
          <p style="margin: 0; color: #9ca3af; font-size: 12px;">
            Este e-mail foi enviado por <strong>${userName}</strong> — Global Office Sistema de Gestão
          </p>
        </div>
      </div>
    `;

    await transporter.sendMail({
      from: `"${userName}" <${userEmail}>`,
      replyTo: userEmail !== smtp.remetente ? userEmail : undefined,
      to: destinatario,
      subject: `Confirmação de Atendimento — ${fmtData(agenda.data)}${agenda.assunto ? ' | ' + agenda.assunto : ''}`,
      html: emailHtml,
    });

    return { success: true, message: `E-mail enviado para ${destinatario}` };
  }

  async sendWhatsappAgendaAtendimento(
    id: number,
    user: JwtPayload,
  ): Promise<{ success: boolean; message: string }> {
    const agenda = await this.findOneAgendaAtendimento(id);

    // Busca celular do cliente na tabela de pessoas
    let destinatario: string | null = null;
    if (agenda.clienteNome) {
      const pessoa = await this.pessoaRepo.findOne({
        where: { nome: ILike(`%${agenda.clienteNome}%`) },
        select: ['celular', 'telefone'],
      });
      const raw: string = (pessoa as any)?.celular || (pessoa as any)?.telefone || '';
      const digits = raw.replace(/\D/g, '');
      if (digits) destinatario = digits.startsWith('55') ? digits : `55${digits}`;
    }
    if (!destinatario) {
      throw new BadRequestException(
        `Nenhum celular encontrado para o cliente "${agenda.clienteNome}". Verifique o cadastro do cliente.`,
      );
    }

    // Formata a mensagem
    const fmtD = (v: string | Date | null): string => {
      if (!v) return '—';
      const s = typeof v === 'string' ? v : v.toISOString();
      const iso = s.includes('T') ? s.split('T')[0] : s;
      const [y, m, d] = iso.split('-');
      return y && m && d ? `${d}/${m}/${y}` : iso;
    };

    const linhas = [
      `*Atendimento Agendado — Global Office*`,
      ``,
      `📅 Data: ${fmtD(agenda.data)}`,
      `⏰ Horário: ${agenda.horaInicio || '—'}${agenda.horaFim ? ' — ' + agenda.horaFim : ''}`,
      agenda.assunto ? `📋 Assunto: ${agenda.assunto}` : null,
      agenda.tipoAtendimento ? `🔷 Tipo: ${agenda.tipoAtendimento}` : null,
      agenda.opcao ? `🔹 Modalidade: ${agenda.opcao}` : null,
      agenda.escritorio ? `🏢 Escritório: ${agenda.escritorio}` : null,
      agenda.executor ? `👤 Responsável: ${agenda.executor}` : null,
      agenda.detalhamento ? `\n📝 Detalhamento:\n${agenda.detalhamento}` : null,
    ].filter(Boolean).join('\n');

    return this.whatsappService.test(user, destinatario, linhas);
  }

  // ─── Agenda Geral ──────────────────────────────────────────────────────────

  async findAllAgendaGeral(): Promise<AgendaGeralEntity[]> {
    return this.agendaGeralRepo.find({
      where: {},
      order: { createdAt: 'DESC' },
    });
  }

  async findOneAgendaGeral(id: number): Promise<AgendaGeralEntity> {
    const record = await this.agendaGeralRepo.findOne({ where: { id } });
    if (!record) throw new NotFoundException('Agenda geral não encontrada');
    return record;
  }

  async createAgendaGeral(body: any): Promise<AgendaGeralEntity> {
    const record = this.agendaGeralRepo.create({
      ...stripProtectedFields(comLinkConferido(body)),
    } as AgendaGeralEntity);
    return this.agendaGeralRepo.save(record);
  }

  async updateAgendaGeral(id: number, body: any): Promise<AgendaGeralEntity> {
    const record = await this.findOneAgendaGeral(id);
    Object.assign(record, stripProtectedFields(comLinkConferido(body)));
    return this.agendaGeralRepo.save(record);
  }

  async removeAgendaGeral(id: number): Promise<void> {
    const record = await this.findOneAgendaGeral(id);
    await this.agendaGeralRepo.delete({ id: record.id });
  }

  // ─── Eventos ───────────────────────────────────────────────────────────────

  async findAllEventos(user: JwtPayload): Promise<EventosEntity[]> {
    // Ordena por mês (posição 4) depois por dia (posição 1) no formato dd/mm
    // O cliente vê os dele e os globais; a Qualidata administra só os globais.
    const qb = this.eventosRepo.createQueryBuilder('e');
    if (user.isMasterTenant) qb.where('e.global');
    return qb
      .orderBy("SUBSTRING(e.dia FROM 4 FOR 2)", 'ASC')
      .addOrderBy("SUBSTRING(e.dia FROM 1 FOR 2)", 'ASC')
      .getMany();
  }

  async findOneEvento(id: number, user: JwtPayload): Promise<EventosEntity> {
    const record = await this.eventosRepo.findOne({ where: { id, ...this.eventoWhere(user) } });
    if (!record) throw new NotFoundException('Evento não encontrado');
    return record;
  }

  async createEvento(body: any, user: JwtPayload): Promise<EventosEntity> {
    // Qualidata cria feriados no catálogo global; clientes criam eventos próprios.
    const record = this.eventosRepo.create({
      ...stripProtectedFields(body),
      global: !!user.isMasterTenant,
    } as EventosEntity);
    const saved = await this.eventosRepo.save(record);
    await this.repassarFeriadosGlobais(user);
    return saved;
  }

  async updateEvento(id: number, body: any, user: JwtPayload): Promise<EventosEntity> {
    const record = await this.findOneEvento(id, user);
    Object.assign(record, stripProtectedFields(body));
    const saved = await this.eventosRepo.save(record);
    await this.repassarFeriadosGlobais(user);
    return saved;
  }

  async removeEvento(id: number, user: JwtPayload): Promise<void> {
    const record = await this.findOneEvento(id, user);
    await this.eventosRepo.delete({ id: record.id, ...this.eventoWhere(user) });
    await this.repassarFeriadosGlobais(user);
  }

  /** Feriados globais ficam no banco central e são copiados para o banco de cada cliente. */
  private async repassarFeriadosGlobais(user: JwtPayload): Promise<void> {
    if (user.isMasterTenant) await this.tenantDatabases.syncCatalogsAll();
  }

  // ─── Feriados móveis — atualização automática em 01/jan ───────────────────

  private calcularPascoa(ano: number): { dia: number; mes: number } {
    const a = ano % 19;
    const b = Math.floor(ano / 100);
    const c = ano % 100;
    const d = Math.floor(b / 4);
    const e = b % 4;
    const f = Math.floor((b + 8) / 25);
    const g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4);
    const k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7;
    const m = Math.floor((a + 11 * h + 22 * l) / 451);
    const mes = Math.floor((h + l - 7 * m + 114) / 31);
    const dia = ((h + l - 7 * m + 114) % 31) + 1;
    return { dia, mes };
  }

  private somarDias(dia: number, mes: number, ano: number, delta: number): { dia: number; mes: number } {
    const d = new Date(ano, mes - 1, dia);
    d.setDate(d.getDate() + delta);
    return { dia: d.getDate(), mes: d.getMonth() + 1 };
  }

  private pad2(n: number): string {
    return n.toString().padStart(2, '0');
  }

  @Cron('0 0 1 1 *') // Todo dia 01 de janeiro às 00:00
  async atualizarFeriadosMoveis(): Promise<void> {
    const ano = new Date().getFullYear();
    const pascoa = this.calcularPascoa(ano);

    const moveis: { evento: string; dia: number; mes: number }[] = [
      { evento: 'Carnaval (Segunda-feira)', ...this.somarDias(pascoa.dia, pascoa.mes, ano, -48) },
      { evento: 'Carnaval (Terça-feira)', ...this.somarDias(pascoa.dia, pascoa.mes, ano, -47) },
      { evento: 'Sexta-feira Santa', ...this.somarDias(pascoa.dia, pascoa.mes, ano, -2) },
      { evento: 'Páscoa', dia: pascoa.dia, mes: pascoa.mes },
      { evento: 'Corpus Christi', ...this.somarDias(pascoa.dia, pascoa.mes, ano, 60) },
    ];

    for (const f of moveis) {
      const novoDia = `${this.pad2(f.dia)}/${this.pad2(f.mes)}`;
      await this.eventosRepo
        .createQueryBuilder()
        .update(EventosEntity)
        .set({ dia: novoDia })
        .where('global AND evento = :evento', { evento: f.evento })
        .execute();
    }
    // Feriados globais: banco central → banco de cada cliente.
    await this.tenantDatabases.syncCatalogsAll();
  }

  // ─── Atendimentos ──────────────────────────────────────────────────────────

  async findAllAtendimentos(pessoaId?: number, modulo?: string): Promise<AtendimentosEntity[]> {
    const where: any = {};
    if (pessoaId) where.pessoaId = pessoaId;
    if (modulo) where.modulo = modulo;
    return this.atendimentosRepo.find({
      where,
      order: { createdAt: 'DESC' },
    });
  }

  async findOneAtendimento(id: number): Promise<AtendimentosEntity> {
    const record = await this.atendimentosRepo.findOne({ where: { id } });
    if (!record) throw new NotFoundException('Atendimento não encontrado');
    return record;
  }

  async createAtendimento(body: any, user: JwtPayload): Promise<AtendimentosEntity> {
    const record = this.atendimentosRepo.create({
      ...stripProtectedFields(body),
      userId: user.sub,
    } as AtendimentosEntity);
    return this.atendimentosRepo.save(record);
  }

  private canEditAtendimento(record: AtendimentosEntity, user: JwtPayload): boolean {
    if (user.isMasterTenant) return true;
    if (user.userType === 'gerente') return true;
    if (user.editarAtendimento) return true;
    return record.userId === user.sub;
  }

  async updateAtendimento(id: number, body: any, user: JwtPayload): Promise<AtendimentosEntity> {
    const record = await this.findOneAtendimento(id);
    if (!this.canEditAtendimento(record, user)) {
      throw new ForbiddenException('Você não tem permissão para editar este atendimento.');
    }
    Object.assign(record, stripProtectedFields(body));
    return this.atendimentosRepo.save(record);
  }

  async removeAtendimento(id: number, user: JwtPayload): Promise<void> {
    const record = await this.findOneAtendimento(id);
    if (!this.canEditAtendimento(record, user)) {
      throw new ForbiddenException('Você não tem permissão para excluir este atendimento.');
    }
    await this.atendimentosRepo.delete({ id: record.id });
  }

  // ─── Banco de Horas ────────────────────────────────────────────────────────

  async findAllBancoHoras(): Promise<BancoHorasEntity[]> {
    return this.bancoHorasRepo.find({
      where: {},
      order: { createdAt: 'DESC' },
    });
  }

  async findOneBancoHoras(id: number): Promise<BancoHorasEntity> {
    const record = await this.bancoHorasRepo.findOne({ where: { id } });
    if (!record) throw new NotFoundException('Lançamento de banco de horas não encontrado');
    return record;
  }

  async createBancoHoras(body: any): Promise<BancoHorasEntity> {
    const record = this.bancoHorasRepo.create({ ...stripProtectedFields(body) } as BancoHorasEntity);
    return this.bancoHorasRepo.save(record);
  }

  async updateBancoHoras(id: number, body: any): Promise<BancoHorasEntity> {
    const record = await this.findOneBancoHoras(id);
    Object.assign(record, stripProtectedFields(body));
    return this.bancoHorasRepo.save(record);
  }

  async removeBancoHoras(id: number): Promise<void> {
    const record = await this.findOneBancoHoras(id);
    await this.bancoHorasRepo.delete({ id: record.id });
  }

  // ─── Cronômetros ───────────────────────────────────────────────────────────

  async findAllCronometros(): Promise<CronometrosEntity[]> {
    return this.cronometrosRepo.find({
      where: {},
      order: { createdAt: 'DESC' },
    });
  }

  async findOneCronometro(id: number): Promise<CronometrosEntity> {
    const record = await this.cronometrosRepo.findOne({ where: { id } });
    if (!record) throw new NotFoundException('Cronômetro não encontrado');
    return record;
  }

  async createCronometro(body: any): Promise<CronometrosEntity> {
    const record = this.cronometrosRepo.create({ ...stripProtectedFields(body) } as CronometrosEntity);
    return this.cronometrosRepo.save(record);
  }

  async updateCronometro(id: number, body: any): Promise<CronometrosEntity> {
    const record = await this.findOneCronometro(id);
    Object.assign(record, stripProtectedFields(body));
    return this.cronometrosRepo.save(record);
  }

  async removeCronometro(id: number): Promise<void> {
    const record = await this.findOneCronometro(id);
    await this.cronometrosRepo.delete({ id: record.id });
  }

  // ─── Tarefas ───────────────────────────────────────────────────────────────

  async findAllTarefas(): Promise<TarefasEntity[]> {
    return this.tarefasRepo.find({
      where: {},
      order: { createdAt: 'DESC' },
    });
  }

  async findOneTarefa(id: number): Promise<TarefasEntity> {
    const record = await this.tarefasRepo.findOne({ where: { id } });
    if (!record) throw new NotFoundException('Tarefa não encontrada');
    return record;
  }

  private sanitizeTarefaDates(body: any): any {
    const DATE_FIELDS = ['dataSolicitacao', 'prazo', 'prazoDesejavel', 'conclusao'];
    const clean: Record<string, unknown> = { ...stripProtectedFields(body) };
    for (const f of DATE_FIELDS) {
      if (f in clean && clean[f] === '') clean[f] = null;
    }
    return clean;
  }

  async createTarefa(body: any, user: JwtPayload): Promise<TarefasEntity & { _emailWarning?: string }> {
    const clean = { ...this.sanitizeTarefaDates(body), statusKanban: 'novas' };
    const record = this.tarefasRepo.create({ ...stripProtectedFields(clean) } as TarefasEntity);
    const saved = await this.tarefasRepo.save(record);
    if (saved.executor) {
      const warning = await this.sendEmailNotificacaoTarefa(saved, user);
      if (warning) return { ...saved, _emailWarning: warning };
    }
    return saved;
  }

  private async sendEmailNotificacaoTarefa(tarefa: TarefasEntity, user: JwtPayload): Promise<string | null> {
    const executor = await this.userRepo.findOne({
      where: { nome: ILike(`%${tarefa.executor}%`) },
      select: ['nome', 'email'],
    });
    if (!executor?.email) {
      return `O executor "${tarefa.executor}" não possui e-mail cadastrado. O aviso de tarefa não foi enviado.`;
    }

    const smtp = await this.findSmtp(user);
    if (!smtp?.host) return null;

    const fmtData = (v: string | null): string => {
      if (!v) return '—';
      const [y, m, d] = v.split('-');
      return y && m && d ? `${d}/${m}/${y}` : v;
    };

    const row = (label: string, value: string, shade: boolean) =>
      `<tr style="${shade ? 'background:#f1f5f9;' : ''}">
        <td style="padding:10px 16px;color:#6b7280;font-size:13px;width:40%;font-weight:600;border-bottom:1px solid #e5e7eb;">${label}</td>
        <td style="padding:10px 16px;color:#111827;font-size:13px;border-bottom:1px solid #e5e7eb;">${value}</td>
      </tr>`;

    const emailHtml = `
      <div style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto;color:#374151;">
        <div style="background:linear-gradient(135deg,#0d1f3d 0%,#1a3a6e 100%);padding:28px 32px;text-align:center;border-radius:8px 8px 0 0;">
          <h1 style="color:white;margin:0;font-size:24px;letter-spacing:1px;">Global Office</h1>
          <p style="color:#94a3b8;margin:6px 0 0;font-size:13px;">Nova Tarefa Atribuída</p>
        </div>
        <div style="background:#f9fafb;padding:32px;border:1px solid #e5e7eb;border-top:none;">
          <p style="font-size:15px;margin:0 0 20px;">Olá, <strong>${tarefa.executor}</strong>!</p>
          <p style="font-size:14px;color:#6b7280;margin:0 0 24px;">
            Uma nova tarefa foi atribuída a você. Confira os detalhes abaixo:
          </p>
          <table style="width:100%;border-collapse:collapse;background:white;border-radius:8px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.08);">
            ${row('Cliente', tarefa.clienteNome || '—', true)}
            ${row('Tipo de Tarefa', tarefa.tipoTarefa || '—', false)}
            ${row('Assunto', tarefa.assunto || '—', true)}
            ${row('Matéria', tarefa.materia || '—', false)}
            ${row('Prazo Desejável', fmtData(tarefa.prazoDesejavel), true)}
            ${row('Prazo Final', fmtData(tarefa.prazo), false)}
            ${row('Gestor Interno', tarefa.gestor || '—', true)}
            ${row('Setor Responsável', tarefa.setorResponsavel || '—', false)}
            ${row('Objeto da Demanda', tarefa.objetoDemanda || '—', true)}
            <tr>
              <td style="padding:10px 16px;color:#6b7280;font-size:13px;font-weight:600;">Data de Solicitação</td>
              <td style="padding:10px 16px;color:#111827;font-size:13px;">${fmtData(tarefa.dataSolicitacao)}</td>
            </tr>
          </table>
          <p style="font-size:13px;color:#9ca3af;margin:24px 0 0;text-align:center;">
            Aviso automático do sistema Global Office. Não responda este e-mail.
          </p>
        </div>
        <div style="background:#1a3a6e;padding:16px 32px;text-align:center;border-radius:0 0 8px 8px;">
          <p style="color:#94a3b8;margin:0;font-size:12px;">© ${new Date().getFullYear()} Global Office</p>
        </div>
      </div>`;

    const transporter = nodemailer.createTransport({
      host: smtp.host,
      port: Number(smtp.porta) || 587,
      secure: Number(smtp.porta) === 465,
      auth: smtp.usuario ? { user: smtp.usuario, pass: smtp.senha } : undefined,
      tls: smtpTls(smtp),
      // Sem criptografia o envio é recusado (impede que alguém no caminho tire o STARTTLS).
      requireTLS: Number(smtp.porta || 587) !== 465,
      connectionTimeout: 15000,
      greetingTimeout: 10000,
    });

    await transporter.sendMail({
      from: `"${smtp.nomePadrao || 'Global Office'}" <${smtp.remetente}>`,
      to: executor.email,
      subject: `📋 Nova Tarefa: ${tarefa.tipoTarefa || 'Tarefa'} — ${tarefa.clienteNome || ''}`,
      html: emailHtml,
    });
    return null;
  }

  async updateTarefa(id: number, body: any): Promise<TarefasEntity> {
    const record = await this.findOneTarefa(id);
    Object.assign(record, this.sanitizeTarefaDates(body));
    return this.tarefasRepo.save(record);
  }

  async removeTarefa(id: number): Promise<void> {
    const record = await this.findOneTarefa(id);
    await this.tarefasRepo.delete({ id: record.id });
  }

  // ─── Ocorrências de Tarefas ────────────────────────────────────────────────

  async findOcorrenciasByTarefa(tarefaId: number): Promise<TarefasOcorrenciasEntity[]> {
    return this.tarefasOcorrenciasRepo.find({
      where: { tarefaId },
      order: { createdAt: 'ASC' },
    });
  }

  async createOcorrenciaTarefa(tarefaId: number, body: any): Promise<TarefasOcorrenciasEntity> {
    await this.findOneTarefa(tarefaId); // a tarefa precisa ser do mesmo cliente
    const data = body.dataOcorrencia === '' ? null : body.dataOcorrencia;
    const record = this.tarefasOcorrenciasRepo.create({
      tarefaId,
      dataOcorrencia: data,
      executor: body.executor || null,
      detalhamento: body.detalhamento || null,
    } as TarefasOcorrenciasEntity);
    return this.tarefasOcorrenciasRepo.save(record);
  }

  async updateOcorrenciaTarefa(id: number, body: any): Promise<TarefasOcorrenciasEntity> {
    const record = await this.tarefasOcorrenciasRepo.findOne({ where: { id } });
    if (!record) throw new NotFoundException('Ocorrência não encontrada');
    record.dataOcorrencia = body.dataOcorrencia || null;
    record.executor = body.executor || null;
    record.detalhamento = body.detalhamento || null;
    return this.tarefasOcorrenciasRepo.save(record);
  }

  async removeOcorrenciaTarefa(id: number): Promise<void> {
    await this.tarefasOcorrenciasRepo.delete({ id });
  }

  // ─── Documentos de Tarefas ─────────────────────────────────────────────────

  async findDocumentosByTarefa(tarefaId: number): Promise<TarefasDocumentosEntity[]> {
    return this.tarefasDocumentosRepo.find({
      where: { tarefaId } as any,
      order: { createdAt: 'ASC' },
    });
  }

  async createDocumentoTarefa(tarefaId: number, body: any, file: Express.Multer.File | undefined): Promise<TarefasDocumentosEntity> {
    await this.findOneTarefa(tarefaId); // a tarefa precisa ser do mesmo cliente
    const record = this.tarefasDocumentosRepo.create({
      tarefaId,
      dataRegistro: body.dataRegistro || null,
      tipoDocumento: body.tipoDocumento || null,
      descricaoDocumento: body.descricaoDocumento || null,
      arquivoNome: file?.originalname ?? body.arquivoNome ?? null,
      arquivoPath: file ? `/uploads/tarefas/${file.filename}` : null,
    } as TarefasDocumentosEntity);
    return this.tarefasDocumentosRepo.save(record);
  }

  async findOneDocumentoTarefa(id: number): Promise<TarefasDocumentosEntity> {
    const record = await this.tarefasDocumentosRepo.findOne({ where: { id } as any });
    if (!record) throw new NotFoundException('Documento não encontrado');
    return record;
  }

  async updateDocumentoTarefa(id: number, body: any, file: Express.Multer.File | undefined): Promise<TarefasDocumentosEntity> {
    const record = await this.tarefasDocumentosRepo.findOne({ where: { id } as any });
    if (!record) throw new NotFoundException('Documento não encontrado');
    record.dataRegistro = body.dataRegistro || null;
    record.tipoDocumento = body.tipoDocumento || null;
    record.descricaoDocumento = body.descricaoDocumento || null;
    if (file) {
      record.arquivoNome = file.originalname;
      record.arquivoPath = `/uploads/tarefas/${file.filename}`;
    }
    return this.tarefasDocumentosRepo.save(record);
  }

  async removeDocumentoTarefa(id: number): Promise<void> {
    await this.tarefasDocumentosRepo.delete({ id } as any);
  }

  // ─── Fluxos de Tarefas ─────────────────────────────────────────────────────

  async findAllFluxosTarefas(): Promise<FluxosTarefasEntity[]> {
    return this.fluxosTarefasRepo.find({
      where: {},
      order: { createdAt: 'DESC' },
    });
  }

  async findOneFluxoTarefa(id: number): Promise<FluxosTarefasEntity> {
    const record = await this.fluxosTarefasRepo.findOne({ where: { id } });
    if (!record) throw new NotFoundException('Fluxo de tarefa não encontrado');
    return record;
  }

  async createFluxoTarefa(body: any): Promise<FluxosTarefasEntity> {
    const record = this.fluxosTarefasRepo.create({ ...stripProtectedFields(body) } as FluxosTarefasEntity);
    return this.fluxosTarefasRepo.save(record);
  }

  async updateFluxoTarefa(id: number, body: any): Promise<FluxosTarefasEntity> {
    const record = await this.findOneFluxoTarefa(id);
    Object.assign(record, stripProtectedFields(body));
    return this.fluxosTarefasRepo.save(record);
  }

  async removeFluxoTarefa(id: number): Promise<void> {
    const record = await this.findOneFluxoTarefa(id);
    await this.fluxosTarefasRepo.delete({ id: record.id });
  }

  /**
   * Cria as tarefas de um fluxo (usado pelas tarefas vinculadas do Jurídico). Cada tarefa
   * com executor avisa por e-mail, como na inclusão pela tela (se o e-mail sair). Devolve
   * quantas criou.
   */
  async gerarTarefasDoFluxo(
    fluxoId: number,
    contexto: ContextoFluxo,
    user: JwtPayload,
  ): Promise<number> {
    const fluxo = await this.fluxosTarefasRepo.findOne({
      where: { id: fluxoId },
    });
    if (!fluxo) return 0;
    const tarefas = tarefasDoFluxo(fluxo, contexto);
    for (const t of tarefas) {
      const salva = await this.tarefasRepo.save(
        this.tarefasRepo.create({ ...t, statusKanban: 'novas' }),
      );
      // O aviso por e-mail vai em segundo plano: um servidor de e-mail lento
      // ou fora do ar não atrasa nem desfaz a gravação das tarefas.
      if (salva.executor)
        void this.sendEmailNotificacaoTarefa(salva, user).catch(() => null);
    }
    return tarefas.length;
  }

  // ─── Documentos Digitalizados ──────────────────────────────────────────────

  async findAllDocDigitalizados(): Promise<DocumentosDigitalizadosEntity[]> {
    return this.docDigitalizadosRepo.find({
      where: {},
      order: { createdAt: 'DESC' },
    });
  }

  async findOneDocDigitalizado(id: number): Promise<DocumentosDigitalizadosEntity> {
    const record = await this.docDigitalizadosRepo.findOne({ where: { id } });
    if (!record) throw new NotFoundException('Documento digitalizado não encontrado');
    return record;
  }

  async createDocDigitalizado(body: any): Promise<DocumentosDigitalizadosEntity> {
    const record = this.docDigitalizadosRepo.create({ ...stripProtectedFields(body) } as DocumentosDigitalizadosEntity);
    return this.docDigitalizadosRepo.save(record);
  }

  async updateDocDigitalizado(id: number, body: any): Promise<DocumentosDigitalizadosEntity> {
    const record = await this.findOneDocDigitalizado(id);
    Object.assign(record, stripProtectedFields(body));
    return this.docDigitalizadosRepo.save(record);
  }

  async removeDocDigitalizado(id: number): Promise<void> {
    const record = await this.findOneDocDigitalizado(id);
    await this.docDigitalizadosRepo.delete({ id: record.id });
  }

  // ─── Documentos Templates ──────────────────────────────────────────────────

  async findAllDocTemplates(): Promise<DocumentosTemplatesEntity[]> {
    return this.docTemplatesRepo.find({
      where: {},
      order: { createdAt: 'DESC' },
    });
  }

  async findOneDocTemplate(id: number): Promise<DocumentosTemplatesEntity> {
    const record = await this.docTemplatesRepo.findOne({ where: { id } });
    if (!record) throw new NotFoundException('Template de documento não encontrado');
    return record;
  }

  async createDocTemplate(body: any): Promise<DocumentosTemplatesEntity> {
    const record = this.docTemplatesRepo.create({ ...stripProtectedFields(body) } as DocumentosTemplatesEntity);
    return this.docTemplatesRepo.save(record);
  }

  async updateDocTemplate(id: number, body: any): Promise<DocumentosTemplatesEntity> {
    const record = await this.findOneDocTemplate(id);
    Object.assign(record, stripProtectedFields(body));
    return this.docTemplatesRepo.save(record);
  }

  async removeDocTemplate(id: number): Promise<void> {
    const record = await this.findOneDocTemplate(id);
    await this.docTemplatesRepo.delete({ id: record.id });
  }

  // ─── Documentos Registrados ────────────────────────────────────────────────

  async findAllDocRegistrados(): Promise<DocumentosRegistradosEntity[]> {
    return this.docRegistradosRepo.find({
      where: {},
      order: { createdAt: 'DESC' },
    });
  }

  async findOneDocRegistrado(id: number): Promise<DocumentosRegistradosEntity> {
    const record = await this.docRegistradosRepo.findOne({ where: { id } });
    if (!record) throw new NotFoundException('Documento registrado não encontrado');
    return record;
  }

  async createDocRegistrado(body: any): Promise<DocumentosRegistradosEntity> {
    const record = this.docRegistradosRepo.create({ ...stripProtectedFields(body) } as DocumentosRegistradosEntity);
    return this.docRegistradosRepo.save(record);
  }

  async updateDocRegistrado(id: number, body: any): Promise<DocumentosRegistradosEntity> {
    const record = await this.findOneDocRegistrado(id);
    Object.assign(record, stripProtectedFields(body));
    return this.docRegistradosRepo.save(record);
  }

  async removeDocRegistrado(id: number): Promise<void> {
    const record = await this.findOneDocRegistrado(id);
    await this.docRegistradosRepo.delete({ id: record.id });
  }

  // ─── Configurações de Folha ───────────────────────────────────────────────

  async findAllConfFolhas(): Promise<ConfiguracoesFolhaEntity[]> {
    return this.confFolhaRepo.find({
      where: {},
      order: { nome: 'ASC' },
    });
  }

  async findOneConfFolha(id: number): Promise<ConfiguracoesFolhaEntity> {
    const record = await this.confFolhaRepo.findOne({ where: { id } });
    if (!record) throw new NotFoundException('Configuração de folha não encontrada');
    return record;
  }

  async createConfFolha(body: any): Promise<ConfiguracoesFolhaEntity> {
    const record = this.confFolhaRepo.create({ ...stripProtectedFields(body) } as ConfiguracoesFolhaEntity);
    return this.confFolhaRepo.save(record);
  }

  async updateConfFolha(id: number, body: any): Promise<ConfiguracoesFolhaEntity> {
    const record = await this.findOneConfFolha(id);
    Object.assign(record, stripProtectedFields(body));
    return this.confFolhaRepo.save(record);
  }

  async removeConfFolha(id: number): Promise<void> {
    const record = await this.findOneConfFolha(id);
    await this.confFolhaRepo.delete({ id: record.id });
  }

  // ─── Documentos Unificados ────────────────────────────────────────────────
  async findAllDocumentosUnificados() {
    const [digitalizados, tarefasDocs, registrados, tarefas, pessoaDocs, pessoas] = await Promise.all([
      this.docDigitalizadosRepo.find({ order: { createdAt: 'DESC' } }),
      this.tarefasDocumentosRepo.find({ order: { createdAt: 'DESC' } }),
      this.docRegistradosRepo.find({ order: { createdAt: 'DESC' } }),
      this.tarefasRepo.find({ select: ['id', 'clienteNome'] }),
      this.pessoaDocRepo.find({ order: { createdAt: 'DESC' } }),
      this.pessoaRepo.find({ select: ['id', 'nome', 'razaoSocial'] }),
    ]);

    const tarefaMap = new Map(tarefas.map(t => [t.id, t.clienteNome]));
    const pessoaMap = new Map(pessoas.map(p => [p.id, p.razaoSocial || p.nome]));

    const unificados = [
      ...digitalizados.map(d => ({
        id: `dig-${d.id}`,
        rawId: d.id,
        origem: 'Digitalizado',
        clienteNome: d.clienteNome ?? '',
        tipoDocumento: d.tipoDocumento ?? '',
        descricao: d.observacao ?? '',
        data: d.recebimento ?? '',
        arquivoPath: d.arquivoPath ?? '',
        arquivoNome: d.arquivoOriginalNome ?? '',
        createdAt: d.createdAt,
      })),
      ...tarefasDocs.map(d => ({
        id: `tar-${d.id}`,
        rawId: d.id,
        origem: 'Tarefa',
        clienteNome: tarefaMap.get(d.tarefaId) ?? '',
        tipoDocumento: d.tipoDocumento ?? '',
        descricao: d.descricaoDocumento ?? '',
        data: d.dataRegistro ?? '',
        arquivoPath: d.arquivoPath ?? '',
        arquivoNome: d.arquivoNome ?? '',
        createdAt: d.createdAt,
      })),
      ...registrados.map(d => ({
        id: `reg-${d.id}`,
        rawId: d.id,
        origem: 'Registrado',
        clienteNome: d.clienteNome ?? '',
        tipoDocumento: d.titulo ?? '',
        descricao: d.processo ?? '',
        data: d.dataGeracao ?? '',
        arquivoPath: '',
        arquivoNome: '',
        createdAt: d.createdAt,
      })),
      ...pessoaDocs.map(d => ({
        id: `cli-${d.id}`,
        rawId: d.id,
        pessoaId: d.pessoaId,
        origem: 'Cliente',
        clienteNome: pessoaMap.get(d.pessoaId) ?? '',
        tipoDocumento: d.tipoDocumento ?? '',
        descricao: d.observacao ?? d.nome ?? '',
        data: '',
        arquivoPath: d.arquivoPath ?? '',
        arquivoNome: d.arquivoNome ?? '',
        createdAt: d.createdAt,
      })),
    ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    return unificados;
  }
}
