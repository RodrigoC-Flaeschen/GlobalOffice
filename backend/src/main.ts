import { NestFactory } from '@nestjs/core';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { NestExpressApplication } from '@nestjs/platform-express';
import { join } from 'path';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: false,
  });
  // Aumenta o limite para suportar imagens em base64 (templates com cabeçalho/rodapé/marca d'água)
  const express = await import('express');
  app.use(express.json({ limit: '20mb' }));
  app.use(express.urlencoded({ extended: true, limit: '20mb' }));
  app.useStaticAssets(join(process.cwd(), 'uploads'), { prefix: '/uploads' });
  const configService = app.get(ConfigService);

  // Prefixo /api, versionamento, validação, interceptors, filtros e o descarte de
  // tenantId vindo do corpo da requisição (ver app.setup.ts).
  configureApp(app);

  // CORS — allow frontend origins (localhost dev + devmania.ai ingress)
  const allowedOrigins = [
    'http://localhost:5173',
    'http://localhost:5174',
    configService.get<string>('FRONTEND_URL'),
  ].filter(Boolean) as string[];

  app.enableCors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      if (allowedOrigins.includes(origin)) return callback(null, true);
      if (/\.devmania\.ai$/.test(origin)) return callback(null, true);
      callback(new Error(`CORS: origin not allowed — ${origin}`));
    },
    credentials: true,
  });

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
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document);

  await app.listen(process.env.PORT ?? 3000);
  console.log(`Application is running on: ${await app.getUrl()}`);
  console.log(`Swagger documentation: ${await app.getUrl()}/api/docs`);
}
bootstrap();
