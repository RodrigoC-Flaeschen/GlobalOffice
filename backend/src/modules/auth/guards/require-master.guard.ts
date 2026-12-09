import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { REQUIRE_MASTER_KEY } from '../decorators';
import { JwtPayload } from '../interfaces/jwt-payload.interface';

@Injectable()
export class RequireMasterGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requireMaster = this.reflector.getAllAndOverride<boolean>(REQUIRE_MASTER_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!requireMaster) return true;

    const request = context.switchToHttp().getRequest();
    const user: JwtPayload = request.user;
    if (!user || !user.isMasterTenant) {
      throw new ForbiddenException('Acesso restrito a administradores da Qualidata');
    }
    return true;
  }
}
