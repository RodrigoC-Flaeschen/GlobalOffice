/*
 * AdministrativoService — CRUD para todos os 11 recursos do módulo Administrativo.
 * Todas as operações são filtradas pelo tenant do usuário logado (tenantIdOf).
 * A Qualidata (master) também é um tenant: não existe mais "tenant_id IS NULL = master".
 * Exceção: eventos com tenant_id NULL são o catálogo global de feriados nacionais,
 * visível para todos e editável apenas pela Qualidata.
 *
 * Nota: o cast explícito `as Entity` nos métodos create() é necessário pois
 * o spread de `body: any` faz o TypeScript resolver o overload de array do
 * `repo.create()`. O cast garante que o retorno é sempre a entidade singular.
 */
import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull, ILike } from 'typeorm';
import { Cron } from '@nestjs/schedule';
import * as nodemailer from 'nodemailer';
import { smtpTls } from 'src/modules/smtp/smtp-tls';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { SmtpConfigEntity } from '../smtp/entities/smtp-config.entity';
import { PessoaEntity } from '../pessoas/entities/pessoa.entity';
import { PessoaDocumentoEntity } from '../pessoas/entities/pessoa-documento.entity';
import { UserEntity } from '../users/entities/user.entity';
import { WhatsappConfigService } from '../whatsapp-config/whatsapp-config.service';
import { MasterTenantService, TenantContext, TenantDatabaseService, stripProtectedFields, tenantIdOf } from 'src/common/tenant';

import { AgendasAtendimentoEntity } from './entities/agendas-atendimento.entity';
import { AgendaGeralEntity } from './entities/agenda-geral.entity';
import { EventosEntity } from './entities/eventos.entity';
import { AtendimentosEntity } from './entities/atendimentos.entity';
import { BancoHorasEntity } from './entities/banco-horas.entity';
import { CronometrosEntity } from './entities/cronometros.entity';
import { TarefasEntity } from './entities/tarefas.entity';
import { FluxosTarefasEntity } from './entities/fluxos-tarefas.entity';
import { DocumentosDigitalizadosEntity } from './entities/documentos-digitalizados.entity';
import { DocumentosTemplatesEntity } from './entities/documentos-templates.entity';
import { DocumentosRegistradosEntity } from './entities/documentos-registrados.entity';
import { ConfiguracoesFolhaEntity } from './entities/configuracoes-folha.entity';
import { TarefasOcorrenciasEntity } from './entities/tarefas-ocorrencias.entity';
import { TarefasDocumentosEntity } from './entities/tarefas-documentos.entity';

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

    private readonly masterTenant: MasterTenantService,
    private readonly tenantDatabases: TenantDatabaseService,
  ) {}

  // Sempre um uuid válido (403 se o usuário não tiver tenant). Nunca null: o TypeORM
  // ignora `where: { tenantId: null }` e retornaria registros de todos os clientes.
  private tenantWhere(user: JwtPayload): { tenantId: string } {
    return { tenantId: tenantIdOf(user) };
  }

  private tenantId(user: JwtPayload): string {
    return tenantIdOf(user);
  }

  /** SMTP do tenant; se não houver, usa o SMTP da Qualidata como fallback. */
  private async findSmtp(user: JwtPayload): Promise<SmtpConfigEntity | null> {
    const own = await this.smtpRepo.findOne({ where: this.tenantWhere(user) });
    if (own?.host) return own;
    const masterId = await this.masterTenant.getId();
    if (!masterId) return own;
    // O SMTP da Qualidata fica no banco central.
    return (await TenantContext.runCentral(() => this.smtpRepo.findOne({ where: { tenantId: masterId } }))) ?? own;
  }

  /** Eventos: Qualidata administra o catálogo global (tenant_id NULL) de feriados. */
  private eventoWhere(user: JwtPayload): { tenantId: string | ReturnType<typeof IsNull> } {
    return user.isMasterTenant ? { tenantId: IsNull() } : this.tenantWhere(user);
  }

  // ─── Agendas de Atendimento ────────────────────────────────────────────────

  async findAllAgendasAtendimento(user: JwtPayload): Promise<AgendasAtendimentoEntity[]> {
    return this.agendasAtendimentoRepo.find({
      where: this.tenantWhere(user),
      order: { createdAt: 'DESC' },
    });
  }

  async findOneAgendaAtendimento(id: number, user: JwtPayload): Promise<AgendasAtendimentoEntity> {
    const record = await this.agendasAtendimentoRepo.findOne({ where: { id, ...this.tenantWhere(user) } });
    if (!record) throw new NotFoundException('Agenda de atendimento não encontrada');
    return record;
  }

  async createAgendaAtendimento(body: any, user: JwtPayload): Promise<AgendasAtendimentoEntity> {
    const record = this.agendasAtendimentoRepo.create({ ...stripProtectedFields(body), tenantId: this.tenantId(user) } as AgendasAtendimentoEntity);
    return this.agendasAtendimentoRepo.save(record);
  }

  async updateAgendaAtendimento(id: number, body: any, user: JwtPayload): Promise<AgendasAtendimentoEntity> {
    const record = await this.findOneAgendaAtendimento(id, user);
    Object.assign(record, stripProtectedFields(body));
    return this.agendasAtendimentoRepo.save(record);
  }

  async removeAgendaAtendimento(id: number, user: JwtPayload): Promise<void> {
    const record = await this.findOneAgendaAtendimento(id, user);
    await this.agendasAtendimentoRepo.delete({ id: record.id, ...this.tenantWhere(user) });
  }

  async sendEmailAgendaAtendimento(
    id: number,
    user: JwtPayload,
    body: { destinatario?: string },
  ): Promise<{ success: boolean; message: string }> {
    const agenda = await this.findOneAgendaAtendimento(id, user);

    // Busca o email do destinatário: prioriza o campo fornecido, depois busca na tabela de pessoas
    let destinatario = body.destinatario?.trim() || null;
    if (!destinatario && agenda.clienteNome) {
      const pessoa = await this.pessoaRepo.findOne({
        where: { nome: ILike(`%${agenda.clienteNome}%`), ...this.tenantWhere(user) },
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
      where: { id: user.sub, ...this.tenantWhere(user) },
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
    const agenda = await this.findOneAgendaAtendimento(id, user);

    // Busca celular do cliente na tabela de pessoas
    let destinatario: string | null = null;
    if (agenda.clienteNome) {
      const pessoa = await this.pessoaRepo.findOne({
        where: { nome: ILike(`%${agenda.clienteNome}%`), ...this.tenantWhere(user) },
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

  async findAllAgendaGeral(user: JwtPayload): Promise<AgendaGeralEntity[]> {
    return this.agendaGeralRepo.find({
      where: this.tenantWhere(user),
      order: { createdAt: 'DESC' },
    });
  }

  async findOneAgendaGeral(id: number, user: JwtPayload): Promise<AgendaGeralEntity> {
    const record = await this.agendaGeralRepo.findOne({ where: { id, ...this.tenantWhere(user) } });
    if (!record) throw new NotFoundException('Agenda geral não encontrada');
    return record;
  }

  async createAgendaGeral(body: any, user: JwtPayload): Promise<AgendaGeralEntity> {
    const record = this.agendaGeralRepo.create({ ...stripProtectedFields(body), tenantId: this.tenantId(user) } as AgendaGeralEntity);
    return this.agendaGeralRepo.save(record);
  }

  async updateAgendaGeral(id: number, body: any, user: JwtPayload): Promise<AgendaGeralEntity> {
    const record = await this.findOneAgendaGeral(id, user);
    Object.assign(record, stripProtectedFields(body));
    return this.agendaGeralRepo.save(record);
  }

  async removeAgendaGeral(id: number, user: JwtPayload): Promise<void> {
    const record = await this.findOneAgendaGeral(id, user);
    await this.agendaGeralRepo.delete({ id: record.id, ...this.tenantWhere(user) });
  }

  // ─── Eventos ───────────────────────────────────────────────────────────────

  async findAllEventos(user: JwtPayload): Promise<EventosEntity[]> {
    // Ordena por mês (posição 4) depois por dia (posição 1) no formato dd/mm
    const qb = this.eventosRepo.createQueryBuilder('e');
    if (user.isMasterTenant) {
      qb.where('e.tenant_id IS NULL');
    } else {
      qb.where('(e.tenant_id = :tid OR e.tenant_id IS NULL)', { tid: tenantIdOf(user) });
    }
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
    const tenantId = user.isMasterTenant ? null : this.tenantId(user);
    const record = this.eventosRepo.create({ ...stripProtectedFields(body), tenantId } as EventosEntity);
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
        .where('tenant_id IS NULL AND evento = :evento', { evento: f.evento })
        .execute();
    }
    // Feriados globais: banco central → banco de cada cliente.
    await this.tenantDatabases.syncCatalogsAll();
  }

  // ─── Atendimentos ──────────────────────────────────────────────────────────

  async findAllAtendimentos(user: JwtPayload, pessoaId?: number, modulo?: string): Promise<AtendimentosEntity[]> {
    const where: any = this.tenantWhere(user);
    if (pessoaId) where.pessoaId = pessoaId;
    if (modulo) where.modulo = modulo;
    return this.atendimentosRepo.find({
      where,
      order: { createdAt: 'DESC' },
    });
  }

  async findOneAtendimento(id: number, user: JwtPayload): Promise<AtendimentosEntity> {
    const record = await this.atendimentosRepo.findOne({ where: { id, ...this.tenantWhere(user) } });
    if (!record) throw new NotFoundException('Atendimento não encontrado');
    return record;
  }

  async createAtendimento(body: any, user: JwtPayload): Promise<AtendimentosEntity> {
    const record = this.atendimentosRepo.create({
      ...stripProtectedFields(body),
      tenantId: this.tenantId(user),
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
    const record = await this.findOneAtendimento(id, user);
    if (!this.canEditAtendimento(record, user)) {
      throw new ForbiddenException('Você não tem permissão para editar este atendimento.');
    }
    Object.assign(record, stripProtectedFields(body));
    return this.atendimentosRepo.save(record);
  }

  async removeAtendimento(id: number, user: JwtPayload): Promise<void> {
    const record = await this.findOneAtendimento(id, user);
    if (!this.canEditAtendimento(record, user)) {
      throw new ForbiddenException('Você não tem permissão para excluir este atendimento.');
    }
    await this.atendimentosRepo.delete({ id: record.id, ...this.tenantWhere(user) });
  }

  // ─── Banco de Horas ────────────────────────────────────────────────────────

  async findAllBancoHoras(user: JwtPayload): Promise<BancoHorasEntity[]> {
    return this.bancoHorasRepo.find({
      where: this.tenantWhere(user),
      order: { createdAt: 'DESC' },
    });
  }

  async findOneBancoHoras(id: number, user: JwtPayload): Promise<BancoHorasEntity> {
    const record = await this.bancoHorasRepo.findOne({ where: { id, ...this.tenantWhere(user) } });
    if (!record) throw new NotFoundException('Lançamento de banco de horas não encontrado');
    return record;
  }

  async createBancoHoras(body: any, user: JwtPayload): Promise<BancoHorasEntity> {
    const record = this.bancoHorasRepo.create({ ...stripProtectedFields(body), tenantId: this.tenantId(user) } as BancoHorasEntity);
    return this.bancoHorasRepo.save(record);
  }

  async updateBancoHoras(id: number, body: any, user: JwtPayload): Promise<BancoHorasEntity> {
    const record = await this.findOneBancoHoras(id, user);
    Object.assign(record, stripProtectedFields(body));
    return this.bancoHorasRepo.save(record);
  }

  async removeBancoHoras(id: number, user: JwtPayload): Promise<void> {
    const record = await this.findOneBancoHoras(id, user);
    await this.bancoHorasRepo.delete({ id: record.id, ...this.tenantWhere(user) });
  }

  // ─── Cronômetros ───────────────────────────────────────────────────────────

  async findAllCronometros(user: JwtPayload): Promise<CronometrosEntity[]> {
    return this.cronometrosRepo.find({
      where: this.tenantWhere(user),
      order: { createdAt: 'DESC' },
    });
  }

  async findOneCronometro(id: number, user: JwtPayload): Promise<CronometrosEntity> {
    const record = await this.cronometrosRepo.findOne({ where: { id, ...this.tenantWhere(user) } });
    if (!record) throw new NotFoundException('Cronômetro não encontrado');
    return record;
  }

  async createCronometro(body: any, user: JwtPayload): Promise<CronometrosEntity> {
    const record = this.cronometrosRepo.create({ ...stripProtectedFields(body), tenantId: this.tenantId(user) } as CronometrosEntity);
    return this.cronometrosRepo.save(record);
  }

  async updateCronometro(id: number, body: any, user: JwtPayload): Promise<CronometrosEntity> {
    const record = await this.findOneCronometro(id, user);
    Object.assign(record, stripProtectedFields(body));
    return this.cronometrosRepo.save(record);
  }

  async removeCronometro(id: number, user: JwtPayload): Promise<void> {
    const record = await this.findOneCronometro(id, user);
    await this.cronometrosRepo.delete({ id: record.id, ...this.tenantWhere(user) });
  }

  // ─── Tarefas ───────────────────────────────────────────────────────────────

  async findAllTarefas(user: JwtPayload): Promise<TarefasEntity[]> {
    return this.tarefasRepo.find({
      where: this.tenantWhere(user),
      order: { createdAt: 'DESC' },
    });
  }

  async findOneTarefa(id: number, user: JwtPayload): Promise<TarefasEntity> {
    const record = await this.tarefasRepo.findOne({ where: { id, ...this.tenantWhere(user) } });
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
    const record = this.tarefasRepo.create({ ...stripProtectedFields(clean), tenantId: this.tenantId(user) } as TarefasEntity);
    const saved = await this.tarefasRepo.save(record);
    if (saved.executor) {
      const warning = await this.sendEmailNotificacaoTarefa(saved, user);
      if (warning) return { ...saved, _emailWarning: warning };
    }
    return saved;
  }

  private async sendEmailNotificacaoTarefa(tarefa: TarefasEntity, user: JwtPayload): Promise<string | null> {
    const executor = await this.userRepo.findOne({
      where: { nome: ILike(`%${tarefa.executor}%`), ...this.tenantWhere(user) },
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

  async updateTarefa(id: number, body: any, user: JwtPayload): Promise<TarefasEntity> {
    const record = await this.findOneTarefa(id, user);
    Object.assign(record, this.sanitizeTarefaDates(body));
    return this.tarefasRepo.save(record);
  }

  async removeTarefa(id: number, user: JwtPayload): Promise<void> {
    const record = await this.findOneTarefa(id, user);
    await this.tarefasRepo.delete({ id: record.id, ...this.tenantWhere(user) });
  }

  // ─── Ocorrências de Tarefas ────────────────────────────────────────────────

  async findOcorrenciasByTarefa(tarefaId: number, user: JwtPayload): Promise<TarefasOcorrenciasEntity[]> {
    return this.tarefasOcorrenciasRepo.find({
      where: { tarefaId, ...this.tenantWhere(user) },
      order: { createdAt: 'ASC' },
    });
  }

  async createOcorrenciaTarefa(tarefaId: number, body: any, user: JwtPayload): Promise<TarefasOcorrenciasEntity> {
    await this.findOneTarefa(tarefaId, user); // a tarefa precisa ser do mesmo cliente
    const data = body.dataOcorrencia === '' ? null : body.dataOcorrencia;
    const record = this.tarefasOcorrenciasRepo.create({
      tarefaId,
      dataOcorrencia: data,
      executor: body.executor || null,
      detalhamento: body.detalhamento || null,
      tenantId: this.tenantId(user),
    } as TarefasOcorrenciasEntity);
    return this.tarefasOcorrenciasRepo.save(record);
  }

  async updateOcorrenciaTarefa(id: number, body: any, user: JwtPayload): Promise<TarefasOcorrenciasEntity> {
    const record = await this.tarefasOcorrenciasRepo.findOne({ where: { id, ...this.tenantWhere(user) } });
    if (!record) throw new NotFoundException('Ocorrência não encontrada');
    record.dataOcorrencia = body.dataOcorrencia || null;
    record.executor = body.executor || null;
    record.detalhamento = body.detalhamento || null;
    return this.tarefasOcorrenciasRepo.save(record);
  }

  async removeOcorrenciaTarefa(id: number, user: JwtPayload): Promise<void> {
    await this.tarefasOcorrenciasRepo.delete({ id, ...this.tenantWhere(user) });
  }

  // ─── Documentos de Tarefas ─────────────────────────────────────────────────

  async findDocumentosByTarefa(tarefaId: number, user: JwtPayload): Promise<TarefasDocumentosEntity[]> {
    return this.tarefasDocumentosRepo.find({
      where: { tarefaId, ...this.tenantWhere(user) } as any,
      order: { createdAt: 'ASC' },
    });
  }

  async createDocumentoTarefa(tarefaId: number, body: any, file: Express.Multer.File | undefined, user: JwtPayload): Promise<TarefasDocumentosEntity> {
    await this.findOneTarefa(tarefaId, user); // a tarefa precisa ser do mesmo cliente
    const record = this.tarefasDocumentosRepo.create({
      tarefaId,
      dataRegistro: body.dataRegistro || null,
      tipoDocumento: body.tipoDocumento || null,
      descricaoDocumento: body.descricaoDocumento || null,
      arquivoNome: file?.originalname ?? body.arquivoNome ?? null,
      arquivoPath: file ? `/uploads/tarefas/${file.filename}` : null,
      tenantId: this.tenantId(user),
    } as TarefasDocumentosEntity);
    return this.tarefasDocumentosRepo.save(record);
  }

  async findOneDocumentoTarefa(id: number, user: JwtPayload): Promise<TarefasDocumentosEntity> {
    const record = await this.tarefasDocumentosRepo.findOne({ where: { id, ...this.tenantWhere(user) } as any });
    if (!record) throw new NotFoundException('Documento não encontrado');
    return record;
  }

  async updateDocumentoTarefa(id: number, body: any, file: Express.Multer.File | undefined, user: JwtPayload): Promise<TarefasDocumentosEntity> {
    const record = await this.tarefasDocumentosRepo.findOne({ where: { id, ...this.tenantWhere(user) } as any });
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

  async removeDocumentoTarefa(id: number, user: JwtPayload): Promise<void> {
    await this.tarefasDocumentosRepo.delete({ id, ...this.tenantWhere(user) } as any);
  }

  // ─── Fluxos de Tarefas ─────────────────────────────────────────────────────

  async findAllFluxosTarefas(user: JwtPayload): Promise<FluxosTarefasEntity[]> {
    return this.fluxosTarefasRepo.find({
      where: this.tenantWhere(user),
      order: { createdAt: 'DESC' },
    });
  }

  async findOneFluxoTarefa(id: number, user: JwtPayload): Promise<FluxosTarefasEntity> {
    const record = await this.fluxosTarefasRepo.findOne({ where: { id, ...this.tenantWhere(user) } });
    if (!record) throw new NotFoundException('Fluxo de tarefa não encontrado');
    return record;
  }

  async createFluxoTarefa(body: any, user: JwtPayload): Promise<FluxosTarefasEntity> {
    const record = this.fluxosTarefasRepo.create({ ...stripProtectedFields(body), tenantId: this.tenantId(user) } as FluxosTarefasEntity);
    return this.fluxosTarefasRepo.save(record);
  }

  async updateFluxoTarefa(id: number, body: any, user: JwtPayload): Promise<FluxosTarefasEntity> {
    const record = await this.findOneFluxoTarefa(id, user);
    Object.assign(record, stripProtectedFields(body));
    return this.fluxosTarefasRepo.save(record);
  }

  async removeFluxoTarefa(id: number, user: JwtPayload): Promise<void> {
    const record = await this.findOneFluxoTarefa(id, user);
    await this.fluxosTarefasRepo.delete({ id: record.id, ...this.tenantWhere(user) });
  }

  // ─── Documentos Digitalizados ──────────────────────────────────────────────

  async findAllDocDigitalizados(user: JwtPayload): Promise<DocumentosDigitalizadosEntity[]> {
    return this.docDigitalizadosRepo.find({
      where: this.tenantWhere(user),
      order: { createdAt: 'DESC' },
    });
  }

  async findOneDocDigitalizado(id: number, user: JwtPayload): Promise<DocumentosDigitalizadosEntity> {
    const record = await this.docDigitalizadosRepo.findOne({ where: { id, ...this.tenantWhere(user) } });
    if (!record) throw new NotFoundException('Documento digitalizado não encontrado');
    return record;
  }

  async createDocDigitalizado(body: any, user: JwtPayload): Promise<DocumentosDigitalizadosEntity> {
    const record = this.docDigitalizadosRepo.create({ ...stripProtectedFields(body), tenantId: this.tenantId(user) } as DocumentosDigitalizadosEntity);
    return this.docDigitalizadosRepo.save(record);
  }

  async updateDocDigitalizado(id: number, body: any, user: JwtPayload): Promise<DocumentosDigitalizadosEntity> {
    const record = await this.findOneDocDigitalizado(id, user);
    Object.assign(record, stripProtectedFields(body));
    return this.docDigitalizadosRepo.save(record);
  }

  async removeDocDigitalizado(id: number, user: JwtPayload): Promise<void> {
    const record = await this.findOneDocDigitalizado(id, user);
    await this.docDigitalizadosRepo.delete({ id: record.id, ...this.tenantWhere(user) });
  }

  // ─── Documentos Templates ──────────────────────────────────────────────────

  async findAllDocTemplates(user: JwtPayload): Promise<DocumentosTemplatesEntity[]> {
    return this.docTemplatesRepo.find({
      where: this.tenantWhere(user),
      order: { createdAt: 'DESC' },
    });
  }

  async findOneDocTemplate(id: number, user: JwtPayload): Promise<DocumentosTemplatesEntity> {
    const record = await this.docTemplatesRepo.findOne({ where: { id, ...this.tenantWhere(user) } });
    if (!record) throw new NotFoundException('Template de documento não encontrado');
    return record;
  }

  async createDocTemplate(body: any, user: JwtPayload): Promise<DocumentosTemplatesEntity> {
    const record = this.docTemplatesRepo.create({ ...stripProtectedFields(body), tenantId: this.tenantId(user) } as DocumentosTemplatesEntity);
    return this.docTemplatesRepo.save(record);
  }

  async updateDocTemplate(id: number, body: any, user: JwtPayload): Promise<DocumentosTemplatesEntity> {
    const record = await this.findOneDocTemplate(id, user);
    Object.assign(record, stripProtectedFields(body));
    return this.docTemplatesRepo.save(record);
  }

  async removeDocTemplate(id: number, user: JwtPayload): Promise<void> {
    const record = await this.findOneDocTemplate(id, user);
    await this.docTemplatesRepo.delete({ id: record.id, ...this.tenantWhere(user) });
  }

  // ─── Documentos Registrados ────────────────────────────────────────────────

  async findAllDocRegistrados(user: JwtPayload): Promise<DocumentosRegistradosEntity[]> {
    return this.docRegistradosRepo.find({
      where: this.tenantWhere(user),
      order: { createdAt: 'DESC' },
    });
  }

  async findOneDocRegistrado(id: number, user: JwtPayload): Promise<DocumentosRegistradosEntity> {
    const record = await this.docRegistradosRepo.findOne({ where: { id, ...this.tenantWhere(user) } });
    if (!record) throw new NotFoundException('Documento registrado não encontrado');
    return record;
  }

  async createDocRegistrado(body: any, user: JwtPayload): Promise<DocumentosRegistradosEntity> {
    const record = this.docRegistradosRepo.create({ ...stripProtectedFields(body), tenantId: this.tenantId(user) } as DocumentosRegistradosEntity);
    return this.docRegistradosRepo.save(record);
  }

  async updateDocRegistrado(id: number, body: any, user: JwtPayload): Promise<DocumentosRegistradosEntity> {
    const record = await this.findOneDocRegistrado(id, user);
    Object.assign(record, stripProtectedFields(body));
    return this.docRegistradosRepo.save(record);
  }

  async removeDocRegistrado(id: number, user: JwtPayload): Promise<void> {
    const record = await this.findOneDocRegistrado(id, user);
    await this.docRegistradosRepo.delete({ id: record.id, ...this.tenantWhere(user) });
  }

  // ─── Configurações de Folha ───────────────────────────────────────────────

  async findAllConfFolhas(user: JwtPayload): Promise<ConfiguracoesFolhaEntity[]> {
    return this.confFolhaRepo.find({
      where: this.tenantWhere(user),
      order: { nome: 'ASC' },
    });
  }

  async findOneConfFolha(id: number, user: JwtPayload): Promise<ConfiguracoesFolhaEntity> {
    const record = await this.confFolhaRepo.findOne({ where: { id, ...this.tenantWhere(user) } });
    if (!record) throw new NotFoundException('Configuração de folha não encontrada');
    return record;
  }

  async createConfFolha(body: any, user: JwtPayload): Promise<ConfiguracoesFolhaEntity> {
    const record = this.confFolhaRepo.create({ ...stripProtectedFields(body), tenantId: this.tenantId(user) } as ConfiguracoesFolhaEntity);
    return this.confFolhaRepo.save(record);
  }

  async updateConfFolha(id: number, body: any, user: JwtPayload): Promise<ConfiguracoesFolhaEntity> {
    const record = await this.findOneConfFolha(id, user);
    Object.assign(record, stripProtectedFields(body));
    return this.confFolhaRepo.save(record);
  }

  async removeConfFolha(id: number, user: JwtPayload): Promise<void> {
    const record = await this.findOneConfFolha(id, user);
    await this.confFolhaRepo.delete({ id: record.id, ...this.tenantWhere(user) });
  }

  // ─── Documentos Unificados ────────────────────────────────────────────────
  async findAllDocumentosUnificados(user: JwtPayload) {
    const tenantWhere = this.tenantWhere(user);

    const [digitalizados, tarefasDocs, registrados, tarefas, pessoaDocs, pessoas] = await Promise.all([
      this.docDigitalizadosRepo.find({ where: tenantWhere, order: { createdAt: 'DESC' } }),
      this.tarefasDocumentosRepo.find({ where: tenantWhere as any, order: { createdAt: 'DESC' } }),
      this.docRegistradosRepo.find({ where: tenantWhere, order: { createdAt: 'DESC' } }),
      this.tarefasRepo.find({ where: tenantWhere, select: ['id', 'clienteNome'] }),
      this.pessoaDocRepo.find({ where: tenantWhere as any, order: { createdAt: 'DESC' } }),
      this.pessoaRepo.find({ where: tenantWhere as any, select: ['id', 'nome', 'razaoSocial'] }),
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
