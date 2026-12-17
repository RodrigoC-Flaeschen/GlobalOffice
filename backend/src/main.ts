import { NestFactory } from '@nestjs/core';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { NestExpressApplication } from '@nestjs/platform-express';
import { join } from 'path';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';
import { ensureJwtSecret } from './common/security/jwt-secret';
import { ensureDataSecretKey } from './common/security/secret-box';
import helmet from 'helmet';
import {
  allowedCorsOrigins,
  rotaDeFormularioPublico,
} from './common/security/cors';


async function bootstrap() {
  // Segredo do login: recusa valores conhecidos e gera um próprio quando não informado.
  ensureJwtSecret();
  ensureDataSecretKey();
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: false,
  });
  // Aumenta o limite para suportar imagens em base64 (templates com cabeçalho/rodapé/marca d'água)
  const express = await import('express');
  app.use(express.json({ limit: '20mb' }));
  app.use(express.urlencoded({ extended: true, limit: '20mb' }));
  // A API fica atrás do nginx (rede interna do Docker): o endereço real de quem acessa
  // vem no X-Forwarded-For. Necessário para o limite de tentativas de login por endereço.
  app.set('trust proxy', 'loopback, linklocal, uniquelocal');
  // Cabeçalhos de segurança (nosniff, anti-clickjacking, HSTS etc.).
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'same-site' },
      // A homologação roda em http: não forçar https nas chamadas da documentação.
      contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } },
    }),
  );
  // Só as fotos (usuários e produtos) ficam públicas. Os nomes são aleatórios e o
  // conteúdo é conferido no envio. Documentos e anexos saem apenas pelas rotas com
  // login de cada módulo (que conferem o cliente).
  app.useStaticAssets(join(process.cwd(), 'uploads', 'fotos'), {
    prefix: '/uploads/fotos',
    dotfiles: 'deny',
    index: false,
    setHeaders: (res, filePath) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
      if (!/\.(png|jpe?g|gif|webp)$/i.test(filePath)) {
        res.setHeader('Content-Type', 'application/octet-stream');
        res.setHeader('Content-Disposition', 'attachment');
      }
    },
  });

  // Prefixo /api, versionamento, validação, interceptors, filtros e o descarte de
  // tenantId vindo do corpo da requisição (ver app.setup.ts).
  configureApp(app);

  // CORS: só endereços exatos (FRONTEND_URL e CORS_ORIGINS, separados por vírgula).
  const allowedOrigins = allowedCorsOrigins(process.env);

  // Exceção: o formulário do site do cliente (crm/entrada) chama de qualquer endereço,
  // sem cookies; quem confere o site autorizado é o próprio CRM, pela chave.
  app.enableCors(
    (req: { url?: string; headers: { origin?: string } }, callback) => {
      if (rotaDeFormularioPublico(req.url))
        return callback(null, {
          origin: true,
          credentials: false,
          methods: ['POST'],
        });
      const origin = req.headers.origin;
      if (!origin || allowedOrigins.includes(origin))
        return callback(null, { origin: true, credentials: true });
      callback(new Error(`CORS: origin not allowed — ${origin}`), {
        origin: false,
      });
    },
  );

  // Swagger configuration
  const config = new DocumentBuilder()
    .setTitle('GlobalOffice API')
    .setDescription('API documentation for GlobalOffice SaaS')
    .setVersion('1.0')
    .addBearerAuth()
    .addTag('Auth', 'Autenticação e autorização')
    .addTag('Tenants', 'Gerenciamento de clientes (master only)')
    .addTag('Tenant Modules', 'Módulos por cliente (master only)')
    .addTag('Users', 'Gerenciamento de usuários')
    .addTag('Profiles', 'Perfis de acesso')
    .addTag('Menu', 'Menu dinâmico do usuário')
    .addTag('Hello World', 'Hello World CRUD example')
    .build();
  // Documentação da API: ligada fora de produção, ou com ENABLE_SWAGGER=true.
  const swaggerOn =
    process.env.ENABLE_SWAGGER === 'true' ||
    (process.env.ENABLE_SWAGGER !== 'false' && process.env.NODE_ENV !== 'production');
  if (swaggerOn) {
    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api/docs', app, document);
  }

  await app.listen(process.env.PORT ?? 3000);
  console.log(`Application is running on: ${await app.getUrl()}`);
  if (swaggerOn) console.log(`Swagger documentation: ${await app.getUrl()}/api/docs`);
}
void bootstrap();
