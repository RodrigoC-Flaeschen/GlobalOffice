/*
 * AuthController — login, refresh, logout, me, troca de senha, forgot-password e reset-password.
 *
 * O token de renovação da sessão vai num cookie protegido (session-cookie.ts) e não
 * aparece no corpo das respostas: os scripts da tela nunca o veem.
 */
import {
  Controller,
  Post,
  Body,
  Get,
  HttpCode,
  HttpStatus,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { RecaptchaService } from './recaptcha.service';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { AuthResetPasswordDto } from './dto/reset-password.dto';
import { TrocarSenhaDto } from './dto/trocar-senha.dto';
import { Public } from './decorators/public.decorator';
import { CurrentUser } from './decorators/current-user.decorator';
import { PermitirSemTrocarSenha } from './decorators/permitir-sem-trocar-senha.decorator';
import { JwtPayload } from './interfaces/jwt-payload.interface';
import { NoModuleRequired } from './decorators/require-module.decorator';
import { clearRefreshCookie, readRefreshCookie, setRefreshCookie } from './session-cookie';

@ApiTags('Auth')
@NoModuleRequired()
@Controller({ path: 'auth', version: '1' })
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly recaptcha: RecaptchaService,
    private readonly config: ConfigService,
  ) {}

  /** Põe o token de renovação no cookie e o tira do corpo da resposta. */
  private entregarSessao<T extends object>(res: Response, result: T): T {
    const token = (result as { refreshToken?: unknown })?.refreshToken;
    if (typeof token !== 'string' || !token) return result;
    const { refreshToken: _r, ...resto } = result as T & { refreshToken: string };
    setRefreshCookie(res, this.config, token);
    return resto as T;
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Login de usuário' })
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) res: Response) {
    // "Não sou um robô": confere com o Google antes de olhar usuário/senha.
    await this.recaptcha.verify(dto.recaptchaToken);
    return this.entregarSessao(res, await this.authService.login(dto));
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Renovar o token de acesso (cookie da sessão)' })
  async refresh(@Body() dto: RefreshTokenDto, @Req() req: Request) {
    const token = readRefreshCookie(req) ?? dto?.refreshToken;
    if (!token) throw new UnauthorizedException('Sessão encerrada. Entre novamente.');
    return this.authService.refresh(token);
  }

  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Sair — encerra a sessão e apaga o cookie' })
  async logout(
    @Body() dto: RefreshTokenDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const token = readRefreshCookie(req) ?? dto?.refreshToken;
    if (token) await this.authService.logout(token);
    clearRefreshCookie(res, this.config);
  }

  @Get('me')
  @ApiBearerAuth()
  @PermitirSemTrocarSenha()
  @ApiOperation({ summary: 'Retorna dados do usuário logado' })
  async me(@CurrentUser() user: JwtPayload) {
    return this.authService.getMe(user.sub);
  }

  @Post('trocar-senha')
  @ApiBearerAuth()
  @PermitirSemTrocarSenha()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Troca a senha do usuário logado (obrigatória no primeiro acesso)' })
  async trocarSenha(
    @CurrentUser() user: JwtPayload,
    @Body() dto: TrocarSenhaDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.entregarSessao(res, await this.authService.trocarSenha(user, dto));
  }

  @Public()
  @Post('verify-2fa')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verifica o código OTP de autenticação em 2 fatores' })
  async verify2FA(
    @Body() dto: { twoFAToken: string; code: string },
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.entregarSessao(res, await this.authService.verify2FA(dto.twoFAToken, dto.code));
  }

  @Public()
  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Solicita recuperação de senha por e-mail' })
  async forgotPassword(@Body() dto: ForgotPasswordDto) {
    await this.authService.forgotPassword(dto);
    return { message: 'Se o usuário existir, um e-mail de recuperação será enviado.' };
  }

  @Public()
  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Redefine a senha usando token de recuperação' })
  async resetPassword(@Body() dto: AuthResetPasswordDto) {
    return this.authService.resetPassword(dto);
  }
}
