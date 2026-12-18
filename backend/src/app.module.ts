import { ThrottlerModule } from '@nestjs/throttler';
import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { HelloWorldModule } from './modules/hello-world/hello-world.module';
import { AuthModule } from './modules/auth/auth.module';
import { TenantsModule } from './modules/tenants/tenants.module';
import { TenantModulesModule } from './modules/tenant-modules/tenant-modules.module';
import { UsersModule } from './modules/users/users.module';
import { MenuModule } from './modules/menu/menu.module';
import { PessoasModule } from './modules/pessoas/pessoas.module';
import { TabelasModule } from './modules/tabelas/tabelas.module';
import { SmtpModule } from './modules/smtp/smtp.module';
import { EscritoriosModule } from './modules/escritorios/escritorios.module';
import { JuridicoModule } from './modules/juridico/juridico.module';
import { EstruturaOrgModule } from './modules/estrutura-org/estrutura-org.module';
import { EmpresasModule } from './modules/empresas/empresas.module';
import { WhatsappConfigModule } from './modules/whatsapp-config/whatsapp-config.module';
import { WhatsappLogsModule } from './modules/whatsapp-logs/whatsapp-logs.module';
import { IndicesCorrecaoModule } from './modules/indices-correcao/indices-correcao.module';
import { IaConfigModule } from './modules/ia-config/ia-config.module';
import { SistemaConfigModule } from './modules/sistema-config/sistema-config.module';
import { AdministrativoModule } from './modules/administrativo/administrativo.module';
import { PontoModule } from './modules/ponto/ponto.module';
import { CrmModule } from './modules/crm/crm.module';
import { NotificacoesModule } from './modules/notificacoes/notificacoes.module';
import { ChatModule } from './modules/chat/chat.module';
import { AjudaModule } from './modules/ajuda/ajuda.module';
import { PainelGestorModule } from './modules/painel-gestor/painel-gestor.module';
import { CadastrosModule } from './modules/cadastros/cadastros.module';
import { FinanceiroModule } from './modules/financeiro/financeiro.module';
import { TenancyModule } from './common/tenant/tenancy.module';
import { EstoqueModule } from './modules/estoque/estoque.module';
import { GestaoCobrancaModule } from './modules/gestao-cobranca/gestao-cobranca.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ScheduleModule.forRoot(),
    // Limite de requisições por endereço (usado nas rotas de login; ver AuthController).
    ThrottlerModule.forRoot([{ name: 'default', ttl: 60_000, limit: 600 }]),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        type: 'postgres',
        host: configService.get('POSTGRES_HOST', 'localhost'),
        port: configService.get<number>('POSTGRES_PORT', 5432),
        username: configService.get('POSTGRES_USER', 'postgres'),
        password: configService.get('POSTGRES_PASSWORD', 'postgres'),
        database: configService.get('POSTGRES_DB', 'postgres'),
        entities: [
          __dirname + '/modules/**/*.entity{.ts,.js}',
          __dirname + '/database/entities/**/*.entity{.ts,.js}',
        ],
        migrations: [__dirname + '/database/migrations/*{.ts,.js}'],
        synchronize: false,
        logging: configService.get('NODE_ENV') !== 'production',
        // Segurança multi-tenant: por padrão o TypeORM IGNORA condições com null/undefined
        // (`where: { tenantId: null }` vira "sem filtro" e devolve dados de todos os
        // clientes). Com 'throw', um filtro vazio vira erro em vez de vazamento.
        invalidWhereValuesBehavior: { null: 'throw', undefined: 'throw' },
      }),
    }),
    TenancyModule,
    HelloWorldModule,
    AuthModule,
    TenantsModule,
    TenantModulesModule,
    UsersModule,
    MenuModule,
    PessoasModule,
    TabelasModule,
    SmtpModule,
    EscritoriosModule,
    JuridicoModule,
    EstruturaOrgModule,
    EmpresasModule,
    WhatsappConfigModule,
    WhatsappLogsModule,
    IndicesCorrecaoModule,
    IaConfigModule,
    SistemaConfigModule,
    AdministrativoModule,
    PontoModule,
    CrmModule,
    NotificacoesModule,
    ChatModule,
    AjudaModule,
    PainelGestorModule,
    CadastrosModule,
    FinanceiroModule,
    EstoqueModule,
    GestaoCobrancaModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
