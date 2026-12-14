import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { JwtPayload } from '../interfaces/jwt-payload.interface';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private configService: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.getOrThrow<string>('JWT_SECRET'),
    });
  }

  async validate(payload: JwtPayload & { iat: number; exp: number }) {
    if (!payload.sub) throw new UnauthorizedException('Token inválido');
    return {
      sub: payload.sub,
      nome: payload.nome ?? '',
      tenantId: payload.tenantId,
      userType: payload.userType,
      isMasterTenant: payload.isMasterTenant || false,
      perfilId: payload.perfilId ?? null,
      modules: payload.modules || [],
      isController: payload.isController || false,
      trocarSenha: payload.trocarSenha === true,
    };
  }
}
