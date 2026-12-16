# Frontend do Global Office: build do Vite + Nginx servindo os arquivos e
# encaminhando /api e /uploads para o backend (mesma origem, sem CORS).

FROM public.ecr.aws/docker/library/node:22-alpine AS builder
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
ARG VITE_API_URL=/api
ARG VITE_RECAPTCHA_DISABLED=false
# Chave PÚBLICA (do site) do reCAPTCHA "Não sou um robô". Vazia = chave de teste do Google.
ARG VITE_RECAPTCHA_SITE_KEY=
ENV VITE_API_URL=${VITE_API_URL} VITE_RECAPTCHA_DISABLED=${VITE_RECAPTCHA_DISABLED} VITE_RECAPTCHA_SITE_KEY=${VITE_RECAPTCHA_SITE_KEY}
# "build:app" = vite build. A checagem de tipos roda separada no CI ("npm run typecheck").
RUN npm run build:app

# nginx sem privilégios de administrador (escuta na porta 8080 dentro do contêiner).
FROM public.ecr.aws/nginx/nginx-unprivileged:1.27-alpine AS runner
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html
EXPOSE 8080
