/*
 * TenancyModule — infraestrutura de isolamento multi-tenant (global).
 *  - TenantContextInterceptor: abre o contexto do tenant em cada requisição
 *    (o middleware tenantContextMiddleware, ligado em app.setup.ts, abre antes dos guards)
 *  - TenantDatabaseService: banco de dados de cada cliente + variáveis do RLS em cada conexão
 *  - MasterTenantService: id do tenant da Qualidata
 */
import { Global, Module, OnModuleInit } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { TenantContextInterceptor } from './tenant-context.interceptor';
import { MasterTenantService } from './master-tenant.service';
import { TenantDatabaseService } from './tenant-database.service';

@Global()
@Module({
  providers: [
    MasterTenantService,
    TenantDatabaseService,
    { provide: APP_INTERCEPTOR, useClass: TenantContextInterceptor },
  ],
  exports: [MasterTenantService, TenantDatabaseService],
})
export class TenancyModule implements OnModuleInit {
  constructor(private readonly tenantDatabases: TenantDatabaseService) {}

  onModuleInit(): void {
    this.tenantDatabases.install();
  }
}
