/*
 * TrocaSenhaGuard — registrado globalmente (APP_GUARD), depois do JwtAuthGuard.
 *
 * Quem entrou com a senha inicial (ou teve a senha redefinida pela gestão) recebe
 * trocarSenha=true no token. Até trocar a senha, só as rotas marcadas com
 * @PermitirSemTrocarSenha() funcionam (trocar a senha, "me" e sair). Assim a obrigação
 * vale também para quem chama a API direto, e não só na tela.
 */
import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY, PERMITIR_SEM_TROCAR_SENHA_KEY } from '../decorators';
import { JwtPayload } from '../interfaces/jwt-payload.interface';

export const TROCA_SENHA_MSG = 'Troque sua senha para continuar.';

@Injectable()
export class TrocaSenhaGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const alvos = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, alvos)) return true;
    if (this.reflector.getAllAndOverride<boolean>(PERMITIR_SEM_TROCAR_SENHA_KEY, alvos)) return true;

    const user: JwtPayload | undefined = context.switchToHttp().getRequest().user;
    if (user?.trocarSenha) throw new ForbiddenException(TROCA_SENHA_MSG);
    return true;
  }
}
