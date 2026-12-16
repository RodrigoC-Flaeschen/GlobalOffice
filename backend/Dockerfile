# ---------- Stage 1: build (compila TypeScript e instala dependências nativas) ----------
FROM public.ecr.aws/docker/library/node:22-alpine AS builder

WORKDIR /app

# Ferramentas necessárias para compilar módulos nativos (better-sqlite3, sqlite3)
RUN apk add --no-cache python3 make g++

COPY package.json package-lock.json ./
RUN npm ci

COPY tsconfig*.json nest-cli.json ./
COPY src ./src

RUN npm run build

# ---------- Stage 2: production deps (apenas dependências de runtime) ----------
FROM public.ecr.aws/docker/library/node:22-alpine AS prod-deps

WORKDIR /app

RUN apk add --no-cache python3 make g++

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

# ---------- Stage 3: runner (imagem final mínima) ----------
FROM public.ecr.aws/docker/library/node:22-alpine AS runner

ENV NODE_ENV=production \
    PORT=3000

WORKDIR /app

# dumb-init para tratar sinais corretamente (SIGTERM/SIGINT) como PID 1
RUN apk add --no-cache dumb-init \
    && addgroup -S nodejs \
    && adduser -S nestjs -G nodejs

# O código fica com dono root (só leitura para a aplicação): mesmo que alguém consiga
# gravar um arquivo pela API, não consegue alterar o código que roda.
COPY package.json package-lock.json ./
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
# Pastas onde a aplicação pode gravar: arquivos enviados e o segredo gerado no 1º uso.
RUN mkdir -p /app/uploads /app/segredos && chown nestjs:nodejs /app/uploads /app/segredos

USER nestjs

EXPOSE 3000

ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "dist/main.js"]

# ---------- Stage extra: migrator (usado pelo docker-compose de homologação) ----------
# Aplica as migrations, cria o usuário restrito do RLS e carrega os dados de teste.
FROM builder AS migrator
RUN apk add --no-cache postgresql-client
COPY scripts ./scripts
# Remove CR de finais de linha do Windows (clone com autocrlf)
RUN find scripts -name "*.sh" -exec sed -i "s/\r$//" {} +
CMD ["sh", "scripts/homologacao/preparar-banco.sh"]
