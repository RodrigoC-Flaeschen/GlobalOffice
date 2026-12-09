/*
 * TenancyModule — infraestrutura de isolamento multi-tenant (global).
 *  - TenantContextInterceptor: abre o contexto do tenant em cada requisição
 *  - hook de RLS: informa o tenant ativo ao PostgreSQL em cada conexão
 *  - MasterTenantService: id do tenant da Qualidata
 */
import { Global, Module, OnModuleInit } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { TenantContextInterceptor } from './tenant-context.interceptor';
import { MasterTenantService } from './master-tenant.service';
import { installRlsConnectionHook } from './rls-connection';

@Global()
@Module({
  providers: [
    MasterTenantService,
    { provide: APP_INTERCEPTOR, useClass: TenantContextInterceptor },
  ],
  exports: [MasterTenantService],
})
export class TenancyModule implements OnModuleInit {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  onModuleInit(): void {
    installRlsConnectionHook(this.dataSource);
  }
}
