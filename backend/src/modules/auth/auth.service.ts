/*
 * AuthService — orchestrates login, refresh, logout, and password recovery use cases.
 * When a CNPJ is provided on login, the user is scoped to that tenant.
 * When CNPJ is empty/absent, the system attempts a master-user login.
 */
import {
  Injectable,
  UnauthorizedException,
  ForbiddenException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { randomBytes, randomInt, timingSafeEqual } from 'crypto';
import { RefreshTokenEntity } from './entities/refresh-token.entity';
import { PasswordResetTokenEntity } from './entities/password-reset-token.entity';
import { TwoFaOtpEntity } from './entities/two-fa-otp.entity';
import { LoginDto } from './dto/login.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { AuthResetPasswordDto } from './dto/reset-password.dto';
import { TrocarSenhaDto } from './dto/trocar-senha.dto';
import { SENHAS_CONHECIDAS, problemaNaSenha } from './dto/senha.rules';
import { REFRESH_DIAS } from './session-cookie';
import { JwtPayload } from './interfaces/jwt-payload.interface';
import { UserEntity } from '../users/entities/user.entity';
import { TenantEntity, TenantStatus } from '../tenants/entities/tenant.entity';
import { TenantModuleEntity } from '../tenant-modules/entities/tenant-module.entity';
import { PessoaEntity } from '../pessoas/entities/pessoa.entity';
import { ClienteContratoEntity } from '../pessoas/entities/cliente-contrato.entity';
import { EmailService } from './email.service';
import { LoginAttempts } from './login-attempts';
import { AcessoUsuarioEntity } from '../users/entities/acesso-usuario.entity';
import {
  MASTER_CNPJ,
  TenantContext,
  hashToken,
  runForToken,
  withTenantPrefix,
} from 'src/common/tenant';

/*
 * Banco por cliente: o cadastro do cliente (tenants) e os módulos contratados ficam no
 * banco central; o usuário, os tokens de sessão e o 2FA ficam no banco do cliente.
 * Os tokens opacos levam o cliente no começo (withTenantPrefix) para o sistema saber em
 * qual banco procurá-los. No banco fica só a impressão digital do token (hashToken).
 *
 * Troca de senha obrigatória: quem entra com a senha inicial (123456) ou tem
 * users.trocar_senha ligado recebe trocarSenha=true no token de acesso, e o
 * TrocaSenhaGuard só deixa usar a troca de senha, o "me" e o sair até a troca ser feita.
 */


/** Mensagem única de login recusado: não revela se o CNPJ ou o usuário existem. */
export const LOGIN_INVALIDO = 'CNPJ, usuário ou senha inválidos';

/** Hash bcrypt de uma senha qualquer, para gastar o mesmo tempo quando o usuário não existe. */
const HASH_FICTICIO = bcrypt.hashSync('senha-que-nao-existe-' + randomBytes(8).toString('hex'), 10);

/** Impressão digital do código 2FA (o código não fica guardado como foi enviado). */
export function hashCodigo2FA(token: string, code: string): string {
  return hashToken(`${token}:${code}`);
}

function iguais(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

function escapeHtml(v: unknown): string {
  return String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly tentativas = new LoginAttempts();
  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly emailService: EmailService,
    @InjectRepository(RefreshTokenEntity)
    private readonly refreshTokenRepo: Repository<RefreshTokenEntity>,
    @InjectRepository(PasswordResetTokenEntity)
    private readonly passwordResetTokenRepo: Repository<PasswordResetTokenEntity>,
    @InjectRepository(TwoFaOtpEntity)
    private readonly twoFaOtpRepo: Repository<TwoFaOtpEntity>,
    @InjectRepository(UserEntity)
    private readonly userRepo: Repository<UserEntity>,
    @InjectRepository(TenantModuleEntity)
    private readonly tenantModuleRepo: Repository<TenantModuleEntity>,
    @InjectRepository(TenantEntity)
    private readonly tenantRepo: Repository<TenantEntity>,
    @InjectRepository(PessoaEntity)
    private readonly pessoaRepo: Repository<PessoaEntity>,
    @InjectRepository(ClienteContratoEntity)
    private readonly contratoRepo: Repository<ClienteContratoEntity>,
    @InjectRepository(AcessoUsuarioEntity)
    private readonly acessoRepo: Repository<AcessoUsuarioEntity>,
  ) {}

  async login(dto: LoginDto) {
    const cnpjDigits = dto.cnpj ? dto.cnpj.replace(/\D/g, '') : '';

    if (!cnpjDigits) {
      throw new UnauthorizedException('Informe o CNPJ para acessar o sistema');
    }

    // Todo usuário pertence a um tenant (inclusive a Qualidata). O CNPJ/CPF informado
    // identifica o tenant; o login é procurado somente dentro dele.
    const tenant = await TenantContext.runCentral(() =>
      this.findTenantForLogin(cnpjDigits),
    );
    if (!tenant) {
      await bcrypt.compare(dto.password ?? '', HASH_FICTICIO);
      throw new UnauthorizedException(LOGIN_INVALIDO);
    }

    // A partir daqui, usuário e tokens ficam no banco do cliente.
    return TenantContext.runInTenant(tenant.id, () =>
      this.loginInTenant(dto, tenant, cnpjDigits),
    );
  }

  private async loginInTenant(
    dto: LoginDto,
    tenant: TenantEntity,
    cnpjDigits: string,
  ) {
    const chaveTentativas = LoginAttempts.chave(tenant.id, dto.login);
    this.tentativas.assertLiberado(chaveTentativas);
    const user: UserEntity | null = await this.userRepo
      .createQueryBuilder('u')
      .addSelect('u.senhaHash')
      .where('LOWER(u.login) = LOWER(:login)', { login: dto.login })
      .andWhere('u.deletedAt IS NULL')
      .getOne();
    if (!user) {
      await bcrypt.compare(dto.password ?? '', HASH_FICTICIO);
      this.tentativas.registrarFalha(chaveTentativas);
      throw new UnauthorizedException(LOGIN_INVALIDO);
    }

    // Validate password
    if (!(await bcrypt.compare(dto.password, user.senhaHash))) {
      this.tentativas.registrarFalha(chaveTentativas);
      throw new UnauthorizedException(LOGIN_INVALIDO);
    }
    this.tentativas.registrarSucesso(chaveTentativas);

    // Check tenant status (Qualidata users bypass — they have access to all tenants)
    const isMasterTenant = cnpjDigits === MASTER_CNPJ;
    await this.assertPodeAcessar(user, tenant, isMasterTenant);

    // Senha inicial (ou a senha de fábrica do master): obriga a troca no primeiro acesso.
    if (!user.trocarSenha && SENHAS_CONHECIDAS.includes(dto.password)) {
      await this.userRepo.update(user.id, { trocarSenha: true } as any);
      user.trocarSenha = true;
    }

    // 2FA check — only for non-master users that have an email
    if (!isMasterTenant && user.email) {
      if (tenant.autenticacao2FA) {
        const code = String(randomInt(100000, 1000000));
        const token = withTenantPrefix(tenant.id, randomBytes(32).toString('hex'));
        const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

        await this.twoFaOtpRepo.save(
          this.twoFaOtpRepo.create({
            userId: user.id,
            token: hashToken(token),
            code: hashCodigo2FA(token, code),
            expiresAt,
          }),
        );

        await this.emailService.send({
          to: user.email,
          subject: 'Código de verificação — Global Office',
          tenantId: tenant.id,
          html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
              <div style="background: #0d1f3d; padding: 30px; text-align: center;">
                <h1 style="color: white; margin: 0;">Global Office</h1>
              </div>
              <div style="padding: 30px; background: #f9fafb;">
                <p>Olá, <strong>${escapeHtml(user.nome)}</strong></p>
                <p>Seu código de verificação para acesso ao sistema é:</p>
                <div style="text-align: center; margin: 30px 0;">
                  <span style="font-size: 42px; font-weight: bold; letter-spacing: 16px; color: #1e54b7;">${code}</span>
                </div>
                <p style="color: #6b7280; font-size: 14px;">Este código é válido por <strong>10 minutos</strong>.</p>
                <p style="color: #6b7280; font-size: 14px;">Se você não tentou fazer login, ignore este e-mail.</p>
              </div>
            </div>
          `,
        });

        return { requires2FA: true, twoFAToken: token };
      }
    }

    let modules: string[] = [];
    if (!isMasterTenant) {
      // Fonte única dos módulos contratados (a mesma usada pelo ModuleGuard).
      modules = await this.activeModules(tenant.id);
    }

    await this.registrarAcesso(user.id);
    return this.issueSession(user, isMasterTenant, modules);
  }

  /** Gera o token de acesso e o de renovação (guardado só como impressão digital). */
  private async issueSession(user: UserEntity, isMasterTenant: boolean, modules: string[]) {
    const trocarSenha = !!user.trocarSenha;
    const tenantId = this.tenantAtual();
    const payload: JwtPayload = {
      sub: user.id,
      nome: user.nome,
      tenantId,
      userType: user.tipo as 'gerente' | 'operador',
      isMasterTenant,
      perfilId: user.perfilId ?? null,
      modules,
      isController: user.isController,
      editarAtendimentoFinanceiro: user.editarAtendimentoFinanceiro ?? false,
      editarAtendimento: user.editarAtendimento ?? false,
      ...(trocarSenha ? { trocarSenha: true } : {}),
    };

    const accessToken = this.jwtService.sign(payload);
    const refreshToken = withTenantPrefix(
      tenantId,
      randomBytes(64).toString('hex'),
    );

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + REFRESH_DIAS);

    await this.refreshTokenRepo.save(
      this.refreshTokenRepo.create({ userId: user.id, token: hashToken(refreshToken), expiresAt }),
    );
    const cliente = await this.tenantDoUsuario();

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        name: user.nome,
        userType: user.tipo,
        isMasterTenant,
        tenantId,
        // Nome do cliente (escritório) mostrado no topo da tela.
        clienteNome: cliente?.nome ?? null,
        isController: user.isController,
        editarAtendimentoFinanceiro: user.editarAtendimentoFinanceiro ?? false,
        editarAtendimento: user.editarAtendimento ?? false,
        modules,
        horarioAcesso: user.horarioAcesso ?? null,
        atalhos: (user.atalhos as string[] | null) ?? [],
        trocarSenha,
      },
    };
  }

  /**
   * Regras para entrar e para continuar logado (login, 2FA e renovação da sessão):
   * usuário ativo e dentro da validade e do horário, e cliente ativo.
   */
  private async assertPodeAcessar(user: UserEntity, tenant: TenantEntity | null, isMasterTenant: boolean) {
    // Check active
    if (!user.isActive) {
      throw new ForbiddenException('Seu acesso ao sistema foi encerrado. Procure seu supervisor.');
    }

    // Check expiration
    if (user.dataExpiracao && new Date(user.dataExpiracao) <= new Date()) {
      throw new ForbiddenException('Seu acesso ao sistema foi encerrado. Procure seu supervisor.');
    }

    // Access time/day restrictions apply only to operador users
    if (user.tipo === 'operador' && user.horarioAcesso) {
      const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' }));
      const dayOfWeek = now.getDay();
      const currentTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const { diasSemana, intervalos } = user.horarioAcesso;

      if (diasSemana?.length && !diasSemana.includes(dayOfWeek)) {
        throw new ForbiddenException('Você não tem permissão para acessar o sistema hoje.');
      }

      const intervalosAtivos = (intervalos ?? []).filter((i) => i.inicio && i.fim);
      if (intervalosAtivos.length > 0) {
        const dentroDoHorario = intervalosAtivos.some(
          (i) => currentTime >= i.inicio && currentTime <= i.fim,
        );
        if (!dentroDoHorario) {
          throw new ForbiddenException('Você está fora do horário permitido para acessar o sistema.');
        }
      }
    }

    if (!isMasterTenant && tenant) {
      // Clientes do Cadastro de Pessoas: o cadastro da pessoa precisa continuar ativo.
      if (tenant.pessoaId) {
        // A pessoa é do cadastro da Qualidata (banco central).
        const pessoa = await TenantContext.runCentral(() =>
          this.pessoaRepo.findOne({ where: { id: tenant.pessoaId! } }),
        );
        if (!pessoa || !pessoa.ativo) {
          throw new ForbiddenException('Escritório suspenso ou inativo');
        }
      }
      if (tenant.status !== TenantStatus.ATIVO && tenant.status !== TenantStatus.TRIAL) {
        throw new ForbiddenException('Escritório suspenso ou inativo');
      }
    }

    if (!isMasterTenant && !tenant) {
      throw new ForbiddenException('Escritório suspenso ou inativo');
    }
  }

  /**
   * Cliente do banco em uso: cada banco tem os usuários de um só cliente (no central, os
   * da Qualidata). O login, a renovação e o token escolhem esse banco pelo cliente.
   */
  private tenantAtual(): string | null {
    return TenantContext.current()?.tenantId ?? null;
  }

  /** Cadastro do cliente (banco central). Cliente excluído volta null. */
  private async tenantDoUsuario(): Promise<TenantEntity | null> {
    const id = this.tenantAtual();
    if (!id) return null;
    return TenantContext.runCentral(() => this.tenantRepo.findOne({ where: { id } }));
  }

  async verify2FA(twoFAToken: string, code: string) {
    return runForToken(twoFAToken, () =>
      this.verify2FAInTenant(twoFAToken, code),
    );
  }

  private async verify2FAInTenant(twoFAToken: string, code: string) {
    const otpRecord = await this.twoFaOtpRepo.findOne({ where: { token: hashToken(twoFAToken) } });

    if (!otpRecord) {
      throw new UnauthorizedException('Token 2FA inválido');
    }
    if (otpRecord.used) {
      throw new UnauthorizedException('Código já utilizado');
    }
    if (otpRecord.expiresAt < new Date()) {
      throw new UnauthorizedException('Código expirado. Faça login novamente.');
    }
    // Um código errado invalida a tentativa: é preciso entrar de novo e receber outro
    // código. Assim não dá para testar os 900 mil códigos possíveis.
    const marcou = await this.twoFaOtpRepo
      .createQueryBuilder()
      .update()
      .set({ used: true } as any)
      .where('id = :id AND used = false', { id: otpRecord.id })
      .execute();
    if (!marcou.affected) {
      throw new UnauthorizedException('Código já utilizado');
    }
    if (typeof code !== 'string' || !iguais(otpRecord.code, hashCodigo2FA(twoFAToken, code))) {
      throw new UnauthorizedException('Código incorreto. Faça login novamente para receber outro código.');
    }

    const user = await this.userRepo.findOne({ where: { id: otpRecord.userId } });
    if (!user) {
      throw new UnauthorizedException('Usuário não encontrado ou inativo');
    }

    const tenantId = this.tenantAtual();
    const isMasterTenant = await this.checkIsMasterTenant(tenantId);
    await this.assertPodeAcessar(user, await this.tenantDoUsuario(), isMasterTenant);
    let modules: string[] = [];
    if (!isMasterTenant && tenantId) {
      modules = await this.activeModules(tenantId);
    }

    await this.registrarAcesso(user.id);
    return this.issueSession(user, isMasterTenant, modules);
  }

  /**
   * Grava a entrada no sistema (tela Controle de Acesso). Uma falha aqui nunca
   * impede o login.
   */
  private async registrarAcesso(userId: string) {
    try {
      await this.acessoRepo.insert({ userId });
    } catch {
      this.logger.warn('Não foi possível registrar o acesso do usuário');
    }
  }

  async forgotPassword(dto: ForgotPasswordDto): Promise<void> {
    // Always return silently — never reveal whether the user/tenant exists
    try {
      const cnpjDigits = dto.cnpj.replace(/\D/g, '');

      // Try raw digits first, then formatted
      const tenant = await TenantContext.runCentral(async () =>
        (await this.tenantRepo.findOne({ where: { cnpj: cnpjDigits } })) ??
        this.tenantRepo.findOne({ where: { cnpj: this.formatCnpj(cnpjDigits) } }),
      );
      if (!tenant) return;
      const tenantId = tenant.id;

      // Usuário e token de troca de senha ficam no banco do cliente.
      const token = withTenantPrefix(tenantId, randomBytes(32).toString('hex'));
      const user = await TenantContext.runInTenant(tenantId, async () => {
        const found = await this.userRepo
          .createQueryBuilder('u')
          .where('LOWER(u.login) = LOWER(:login)', { login: dto.login })
          .andWhere('u.deletedAt IS NULL')
          .getOne();
        if (!found || !found.email) return null;
        const expiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000);
        await this.passwordResetTokenRepo.save(
          this.passwordResetTokenRepo.create({ userId: found.id, token: hashToken(token), expiresAt }),
        );
        return found;
      });
      if (!user || !user.email) return;

      const frontendUrl = this.configService.get<string>('FRONTEND_URL', 'http://localhost:5173');
      const resetUrl = `${frontendUrl}/reset-password?token=${token}`;

      await this.emailService.sendPasswordResetEmail(user.email, resetUrl, user.nome);
    } catch {
      // Swallow all errors — never reveal internal state
    }
  }

  async resetPassword(dto: AuthResetPasswordDto): Promise<{ success: boolean; message: string }> {
    return runForToken(dto.token, () => this.resetPasswordInTenant(dto));
  }

  private async resetPasswordInTenant(
    dto: AuthResetPasswordDto,
  ): Promise<{ success: boolean; message: string }> {
    const problema = problemaNaSenha(dto.newPassword);
    if (problema) throw new BadRequestException(problema);

    const tokenRecord = await this.passwordResetTokenRepo.findOne({
      where: { token: hashToken(dto.token) },
    });

    if (!tokenRecord || tokenRecord.used || tokenRecord.expiresAt < new Date()) {
      throw new BadRequestException('Token inválido ou expirado');
    }

    const user = await this.userRepo
      .createQueryBuilder('u')
      .addSelect('u.senhaHash')
      .where('u.id = :id', { id: tokenRecord.userId })
      .andWhere('u.deletedAt IS NULL')
      .getOne();

    if (!user) {
      throw new BadRequestException('Token inválido ou expirado');
    }

    // Update password
    const senhaHash = await bcrypt.hash(dto.newPassword, 10);
    await this.userRepo.update(user.id, { senhaHash, trocarSenha: false } as any);

    // Mark token as used
    await this.passwordResetTokenRepo.update(tokenRecord.id, { used: true });

    // Invalidate all refresh tokens for this user
    await this.refreshTokenRepo.delete({ userId: user.id });

    return { success: true, message: 'Senha atualizada com sucesso' };
  }

  async refresh(refreshToken: string) {
    return runForToken(refreshToken, () => this.refreshInTenant(refreshToken));
  }

  private async refreshInTenant(refreshToken: string) {
    const tokenRecord = await this.refreshTokenRepo.findOne({
      where: { token: hashToken(refreshToken) },
    });
    if (!tokenRecord || tokenRecord.expiresAt < new Date()) {
      throw new UnauthorizedException('Refresh token inválido ou expirado');
    }

    const user = await this.userRepo.findOne({ where: { id: tokenRecord.userId } });
    if (!user || !user.isActive) throw new UnauthorizedException('Usuário inativo');

    const tenantId = this.tenantAtual();
    const isMasterTenant = await this.checkIsMasterTenant(tenantId);
    // As mesmas regras do login: usuário bloqueado, vencido, fora do horário ou cliente
    // suspenso/excluído não renova a sessão (antes valia por até 30 dias).
    try {
      await this.assertPodeAcessar(user, await this.tenantDoUsuario(), isMasterTenant);
    } catch (e) {
      await this.refreshTokenRepo.delete({ id: tokenRecord.id } as any);
      throw new UnauthorizedException((e as Error).message);
    }
    let modules: string[] = [];
    if (!isMasterTenant && tenantId) {
      modules = await this.activeModules(tenantId);
    }

    const payload: JwtPayload = {
      sub: user.id,
      nome: user.nome,
      tenantId,
      userType: user.tipo as 'gerente' | 'operador',
      isMasterTenant,
      perfilId: user.perfilId ?? null,
      modules,
      isController: user.isController,
      editarAtendimentoFinanceiro: user.editarAtendimentoFinanceiro ?? false,
      editarAtendimento: user.editarAtendimento ?? false,
      ...(user.trocarSenha ? { trocarSenha: true } : {}),
    };

    const accessToken = this.jwtService.sign(payload);
    return { accessToken };
  }

  async logout(refreshToken: string) {
    await runForToken(refreshToken, () =>
      this.refreshTokenRepo.delete({ token: hashToken(refreshToken) }),
    );
  }

  async getMe(userId: string) {
    const user = await this.userRepo.findOne({ where: { id: userId } });
    if (!user) throw new UnauthorizedException('Usuário não encontrado');

    const tenantId = this.tenantAtual();
    const isMasterTenant = await this.checkIsMasterTenant(tenantId);
    let modules: string[] = [];
    if (!isMasterTenant && tenantId) {
      modules = await this.activeModules(tenantId);
    }

    const cliente = await this.tenantDoUsuario();

    return {
      id: user.id,
      name: user.nome,
      email: user.email,
      userType: user.tipo,
      isMasterTenant,
      tenantId,
      // Nome do cliente (escritório) mostrado no topo da tela.
      clienteNome: cliente?.nome ?? null,
      isController: user.isController,
      editarAtendimentoFinanceiro: user.editarAtendimentoFinanceiro ?? false,
      editarAtendimento: user.editarAtendimento ?? false,
      modules,
      photoUrl: user.photoUrl ?? null,
      atalhos: (user.atalhos as string[] | null) ?? [],
      trocarSenha: !!user.trocarSenha,
    };
  }

  /**
   * Troca de senha pelo próprio usuário (obrigatória no primeiro acesso). Roda no banco
   * do cliente do token. Encerra as outras sessões e devolve uma sessão nova, já sem a
   * obrigação de troca.
   */
  async trocarSenha(jwtUser: JwtPayload, dto: TrocarSenhaDto) {
    const user = await this.userRepo
      .createQueryBuilder('u')
      .addSelect('u.senhaHash')
      .where('u.id = :id', { id: jwtUser.sub })
      .andWhere('u.deletedAt IS NULL')
      .getOne();
    if (!user || !user.isActive) throw new UnauthorizedException('Usuário não encontrado ou inativo');

    if (!(await bcrypt.compare(dto.senhaAtual ?? '', user.senhaHash))) {
      throw new BadRequestException('A senha atual não confere.');
    }
    const problema = problemaNaSenha(dto.novaSenha);
    if (problema) throw new BadRequestException(problema);
    if (dto.novaSenha === dto.senhaAtual) {
      throw new BadRequestException('A nova senha precisa ser diferente da atual.');
    }

    const senhaHash = await bcrypt.hash(dto.novaSenha, 10);
    await this.userRepo.update(user.id, { senhaHash, trocarSenha: false } as any);
    await this.refreshTokenRepo.delete({ userId: user.id });
    user.trocarSenha = false;

    const tenantId = this.tenantAtual();
    const isMasterTenant = await this.checkIsMasterTenant(tenantId);
    const modules = !isMasterTenant && tenantId ? await this.activeModules(tenantId) : [];
    return this.issueSession(user, isMasterTenant, modules);
  }

  /** Localiza o tenant pelo CPF/CNPJ (com ou sem máscara) ou pela pessoa que o originou. */
  private async findTenantForLogin(cnpjDigits: string): Promise<TenantEntity | null> {
    const byDocumento = await this.tenantRepo
      .createQueryBuilder('t')
      .where("regexp_replace(t.cnpj, '[^0-9]', '', 'g') = :cnpj", { cnpj: cnpjDigits })
      .andWhere('t.deleted_at IS NULL')
      .getOne();
    if (byDocumento) return byDocumento;

    // Cliente cuja pessoa (cadastro da Qualidata) teve o CPF/CNPJ alterado depois.
    return this.tenantRepo
      .createQueryBuilder('t')
      .innerJoin(PessoaEntity, 'p', 'p.id = t.pessoa_id')
      .where("regexp_replace(p.cpf_cnpj, '[^0-9]', '', 'g') = :cnpj", { cnpj: cnpjDigits })
      .andWhere('t.deleted_at IS NULL')
      .andWhere('p.deleted_at IS NULL')
      .getOne();
  }

  private async checkIsMasterTenant(tenantId: string | null): Promise<boolean> {
    if (!tenantId) return false;
    const tenant = await TenantContext.runCentral(() =>
      this.tenantRepo.findOne({ where: { id: tenantId } }),
    );
    if (!tenant) return false;
    return tenant.cnpj.replace(/\D/g, '') === MASTER_CNPJ;
  }

  /** Módulos contratados ativos, lidos no banco central (a mesma fonte do ModuleGuard). */
  private async activeModules(tenantId: string): Promise<string[]> {
    const rows = await TenantContext.runCentral(() =>
      this.tenantModuleRepo.find({ where: { tenantId, isActive: true } }),
    );
    return rows.map((tm) => tm.moduleCode);
  }

  /** Formats 14 raw CNPJ digits to XX.XXX.XXX/XXXX-XX */
  private formatCnpj(digits: string): string {
    return digits
      .replace(/^(\d{2})(\d)/, '$1.$2')
      .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
      .replace(/\.(\d{3})(\d)/, '.$1/$2')
      .replace(/(\d{4})(\d)/, '$1-$2');
  }

  /** Formats 11 raw CPF digits to XXX.XXX.XXX-XX */
  private formatCpf(digits: string): string {
    return digits
      .replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4');
  }
}
