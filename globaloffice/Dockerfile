# syntax=docker/dockerfile:1.7
# Frontend do Global Office: build do Vite + Nginx servindo os arquivos e
# encaminhando /api e /uploads para o backend (mesma origem, sem CORS).

FROM node:22-alpine AS builder
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
ARG VITE_API_URL=/api
ARG VITE_RECAPTCHA_DISABLED=false
ENV VITE_API_URL=${VITE_API_URL} VITE_RECAPTCHA_DISABLED=${VITE_RECAPTCHA_DISABLED}
# "build:app" = vite build. A checagem de tipos roda separada no CI ("npm run typecheck").
RUN npm run build:app

FROM nginx:1.27-alpine AS runner
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html
EXPOSE 80
