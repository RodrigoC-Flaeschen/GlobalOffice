import { Module, forwardRef } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { EmailService } from './email.service';
import { RecaptchaService } from './recaptcha.service';
import { JwtStrategy } from './strategies/jwt.strategy';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RequireMasterGuard } from './guards/require-master.guard';
import { TrocaSenhaGuard } from './guards/troca-senha.guard';
import { ModuleGuard } from './guards/module.guard';
import { PermissionGuard } from './guards/permission.guard';
import { TenantGuard } from './guards/tenant.guard';
import { RefreshTokenEntity } from './entities/refresh-token.entity';
import { PasswordResetTokenEntity } from './entities/password-reset-token.entity';
import { TwoFaOtpEntity } from './entities/two-fa-otp.entity';
import { UserEntity } from '../users/entities/user.entity';
import { TenantEntity } from '../tenants/entities/tenant.entity';
import { TenantModuleEntity } from '../tenant-modules/entities/tenant-module.entity';
import { TenantModulesModule } from '../tenant-modules/tenant-modules.module';
import { UsersModule } from '../users/users.module';
import { SistemaConfigModule } from '../sistema-config/sistema-config.module';
import { PessoaEntity } from '../pessoas/entities/pessoa.entity';
import { ClienteContratoEntity } from '../pessoas/entities/cliente-contrato.entity';
import { SmtpConfigEntity } from '../smtp/entities/smtp-config.entity';
import { AcessoUsuarioEntity } from '../users/entities/acesso-usuario.entity';

@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (cs: ConfigService) => ({
        secret: cs.getOrThrow<string>('JWT_SECRET'),
        signOptions: { expiresIn: (cs.get('JWT_EXPIRATION', '8h')) as any },
      }),
    }),
    TypeOrmModule.forFeature([
      RefreshTokenEntity,
      PasswordResetTokenEntity,
      TwoFaOtpEntity,
      UserEntity,
      TenantEntity,
      TenantModuleEntity,
      PessoaEntity,
      ClienteContratoEntity,
      SmtpConfigEntity,
      AcessoUsuarioEntity,
    ]),
    forwardRef(() => TenantModulesModule),
    forwardRef(() => UsersModule),
    SistemaConfigModule,
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    EmailService,
    RecaptchaService,
    JwtStrategy,
    JwtAuthGuard,
    RequireMasterGuard,
    ModuleGuard,
    PermissionGuard,
    TenantGuard,
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: TrocaSenhaGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RequireMasterGuard,
    },
    {
      provide: APP_GUARD,
      useClass: ModuleGuard,
    },
    {
      provide: APP_GUARD,
      useClass: PermissionGuard,
    },
  ],
  exports: [AuthService, EmailService, JwtAuthGuard, RequireMasterGuard, ModuleGuard, PermissionGuard, TenantGuard, JwtModule],
})
export class AuthModule {}
