/*
 * Configuração comum da aplicação HTTP (usada pelo main.ts e pelos testes e2e).
 */
import {
  INestApplication,
  ValidationPipe,
  VersioningType,
} from '@nestjs/common';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { ConfigService } from '@nestjs/config';
import { stripTenantKeysDeep } from './common/tenant/tenant-scope';
import { tenantContextMiddleware } from './common/tenant/tenant-context.middleware';

export function configureApp(app: INestApplication): void {
  // O tenant vem sempre do token: qualquer tenantId/tenant_id enviado no corpo é descartado.
  app.use((req: { body?: unknown }, _res: unknown, next: () => void) => {
    stripTenantKeysDeep(req.body);
    next();
  });

  // Abre o contexto do cliente antes dos guards: cada cliente tem o próprio banco e os
  // guards já consultam o banco (perfis, permissões).
  app.use(
    tenantContextMiddleware(
      app.get(ConfigService).getOrThrow<string>('JWT_SECRET'),
    ),
  );

  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: false },
    }),
  );
  app.useGlobalInterceptors(new TransformInterceptor());
  app.useGlobalFilters(new HttpExceptionFilter());
}
