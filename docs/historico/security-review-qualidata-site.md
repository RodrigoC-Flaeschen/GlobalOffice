# Security Review Report - Qualidata Site (Re-Review pós-correções)

## Executive Summary

- **Review date**: 2026-06-17
- **Reviewed files**: 5 files (4 corrigidos + 1 consumidor client)
- **Vulnerabilities found**: 0 bloqueadores. (Critical: 0 | High: 0 | Medium: 0 | Low: 1 risco aceito)
- **Verdict**: **APROVADO**

Re-review focado nas correções aplicadas após o parecer anterior (REPROVADO por 1 High). Todos os findings bloqueadores e Medium foram resolvidos: o endpoint público `/api/contato` agora aplica rate limiting por IP (5 req/hora) **antes** de qualquer parsing ou envio de e-mail, retornando HTTP 429; o fallback de e-mail sem SMTP não loga mais PII e falha explicitamente em produção; e todos os campos de texto livre têm `max()` no schema Zod. As correções **não introduziram novos problemas exploráveis** acima do threshold de confiança. O único item remanescente (ausência de checagem de Origin/CSRF) permanece como risco aceito de baixíssimo impacto, conforme já documentado.

---

## Reviewed Files (with risk classification)

1. 🔥 `/workspace/site/lib/rate-limit.ts` — Rate limiter em memória (NOVO; controle anti-abuso)
2. 🔥 `/workspace/site/app/api/contato/route.ts` — Route Handler público (rate limit, parse, honeypot, validação, envio)
3. 🔥 `/workspace/site/lib/mailer.ts` — Integração Nodemailer (sink de e-mail, fallback de log)
4. ⚠️ `/workspace/site/lib/contact-schema.ts` — Schema de validação Zod (DTO, bounds)
5. ⚠️ `/workspace/site/components/sections/ContactForm.tsx` — Formulário client (honeypot, submit)

---

## Verificação dos Findings Anteriores

### 🟡 High #1 (BLOQUEADOR) — Endpoint público sem rate limiting → **RESOLVIDO** ✅

- **Onde**: `/workspace/site/app/api/contato/route.ts:17-26` + `/workspace/site/lib/rate-limit.ts:28-47`
- **Verificação**:
  - O limite é aplicado **antes** de `request.json()`, do honeypot, da validação Zod e de `sendContactEmail()`. É a primeira operação do handler (`route.ts:18`). ✅
  - Limite configurado em **5 req/IP/hora** (`RATE_LIMIT = 5`, `RATE_WINDOW_MS = 60*60*1000` em `route.ts:13-14`), passado para `rateLimit(ip, 5, 3_600_000)`. ✅
  - Retorna **HTTP 429** com corpo genérico quando excedido (`route.ts:21-25`). ✅
  - Lógica do limiter correta: primeira requisição (ou após `resetAt`) reinicia a janela com `count:1`; dentro da janela incrementa até `count >= limit`, quando passa a retornar `false` (`rate-limit.ts:36-46`). Janela do tipo fixed-window por `resetAt`. ✅
  - Como o limiter roda antes do parse, **todas** as tentativas (inclusive payloads inválidos/honeypot) consomem cota — comportamento mais seguro, conta o abuso real. ✅
- **Data flow validado**: `POST /api/contato` → `rateLimit(ip,...)` → (se ok) `safeParse` → `sendContactEmail` → `transporter.sendMail`. O sink de e-mail só é alcançado dentro do orçamento de 5/hora por IP.
- **Conclusão**: bloqueador removido. CAPTCHA continua sendo recomendação complementar da regra `07` (não bloqueante isoladamente; rate limit satisfaz o requisito mínimo anti-abuso).

### 🟠 Medium #1 — PII logada no fallback sem SMTP → **RESOLVIDO** ✅

- **Onde**: `/workspace/site/lib/mailer.ts:74-86`
- **Verificação**:
  - Em produção sem SMTP: `throw new Error(...)` (`mailer.ts:79`) → handler retorna 500. Nenhum log de PII. ✅
  - Em desenvolvimento sem SMTP: loga apenas `Destinatário` (endereço comercial fixo) e `Assunto` (`mailer.ts:82-83`). `nome`, `email`, `telefone`, `mensagem` **não** são mais logados (`textBody` não vai mais para o console). ✅
  - Confirmado via leitura: não há mais `console.log(textBody)` em nenhum caminho.
- **Conclusão**: PII do visitante não vaza para logs. Resolvido.

### 🟠 Medium #2 — Campos sem `max()` no schema Zod → **RESOLVIDO** ✅

- **Onde**: `/workspace/site/lib/contact-schema.ts:10-33`
- **Verificação dos limites solicitados**:
  - `nome` → `.max(100)` ✅
  - `email` → `.max(254)` ✅ (alinhado ao RFC 5321)
  - `empresa` → `.max(150)` ✅
  - `mensagem` → `.max(2000)` ✅
  - `telefone` → `.max(20)` (já existia) ✅
  - `website` (honeypot) → `.max(0).optional()` ✅
- **Conclusão**: bounds checking server-side completo. O `subject` derivado de `empresa` agora é limitado a 150 chars. Resolvido.

### 🔵 Low #1 — Sem checagem de Origin/CSRF → **PERMANECE (risco aceito)** ℹ️

- **Onde**: `/workspace/site/app/api/contato/route.ts` — nenhuma validação de `Origin`/`Referer`, nenhum CORS restritivo explícito.
- **Análise**: impacto continua baixo. O endpoint exige `Content-Type: application/json` (um `<form>` cross-site simples não consegue forjar sem disparar preflight CORS, que não está habilitado para origens externas) e **não muta estado de um usuário-vítima** — apenas dispara e-mail para a própria empresa, agora limitado a 5/hora/IP. Não há sessão/cookie de autenticação a ser abusado, então o vetor clássico de CSRF não se aplica.
- **Recomendação (não bloqueante)**: validar `Origin`/`Host` no início do handler como defesa-em-profundidade (exemplo já fornecido no review anterior). Mantido como Low/aceito.

---

## Novos Problemas Introduzidos pelas Correções

Análise dedicada aos artefatos novos/alterados. Nenhum finding acima do threshold de 80%.

- **`x-forwarded-for` spoofável (informativo, abaixo do threshold)**: `route.ts:18-19` confia no header `X-Forwarded-For` (primeiro valor) como identidade de IP. Um atacante pode rotacionar/forjar esse header para contornar o limite por IP. Mitigação: atrás de um proxy/CDN confiável (modelo de deploy da regra `09`), o proxy sobrescreve/anexa o IP real; o `rate-limit.ts` já documenta a migração para Redis/Upstash em produção multi-instância (`rate-limit.ts:5-6`). Não é regressão explorável com alta confiança — mantido como hardening, **não** reportado como vulnerabilidade.
- **Crescimento ilimitado do `Map` (`hitMap`)**: classe DoS/exaustão de memória — **fora de escopo** por política (entradas expiram logicamente por `resetAt`, mas não há GC ativo). Recomendação opcional de limpeza periódica, sem impacto de segurança explorável.
- **Import estático do Nodemailer (`mailer.ts:10`)**: módulo é server-only e não é importado por client components (`ContactForm.tsx` chama via `fetch`, não importa `mailer`). Sem vazamento de segredo para o bundle. ✅ Sem problema.
- **Sem novos sinks**: nenhuma nova interpolação não-escapada, eval, query SQL, exec, redirect ou deserialização introduzidos. O HTML do e-mail continua passando por `escapeHtml()` em todos os campos (`mailer.ts:50-69`).

---

## Positive Security Practices (mantidas/reforçadas)

- ✅ **Rate limiting** aplicado como primeira operação do handler, antes do sink de e-mail, com 429 correto.
- ✅ **Fallback de e-mail seguro**: falha explícita em produção sem SMTP; log apenas de metadados não-sensíveis em dev.
- ✅ **Bounds checking completo** no schema Zod (todos os campos de texto com `min`/`max`).
- ✅ **XSS no e-mail mitigado**: `escapeHtml()` em todos os campos interpolados no HTML (`mailer.ts:50-69`).
- ✅ **Validação server-side com Zod** independente do client (`route.ts:51`).
- ✅ **Segredos SMTP server-side** (sem prefixo `NEXT_PUBLIC_`), fora do bundle do cliente.
- ✅ **Mensagens de erro genéricas** ao cliente; log de erro apenas com `.message`, sem stack/segredos (`route.ts:75`).
- ✅ **Honeypot** anti-spam mantido com descarte silencioso (200) para não sinalizar bots (`route.ts:40-48`).
- ✅ **Header injection não explorável** (Nodemailer 9.0.1 sanitiza CR/LF; `email` validado por `z.string().email()`).
- ✅ **Headers de segurança** no `next.config.ts` (X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy; `poweredByHeader:false`).

---

## Technical Validations Performed

### Fluxo do rate limit
- Leitura linha-a-linha de `route.ts` confirmou ordem: `rateLimit()` → `json()` → honeypot → `safeParse()` → `sendContactEmail()`. O sink de e-mail é inalcançável quando o limite é excedido.
- Lógica de `rate-limit.ts` validada para os três estados (nova janela, dentro do limite, limite excedido).

### Fallback de e-mail
- Confirmado que nenhum caminho de `mailer.ts` loga `nome`/`email`/`telefone`/`mensagem`. Produção sem SMTP lança erro; dev loga só destinatário+assunto.

### Schema
- Conferidos os `max()` contra os valores requeridos (nome 100, email 254, empresa 150, mensagem 2000, telefone 20) — todos presentes e corretos.

### Banco de dados / Cache
- Não aplicável — o fluxo não toca Postgres nem Redis (envio direto via SMTP; rate limit em memória).

---

## Out of Scope (intentionally excluded)

- **Spoofing de `X-Forwarded-For`** — Reason: dependente do modelo de proxy; abaixo do threshold de 80% como vuln explorável; mitigado por deploy atrás de CDN/proxy confiável e pela recomendação documentada de Redis.
- **Crescimento de memória do `Map` do rate limiter** — Reason: classe DoS/exaustão de recursos, fora de escopo.
- **CAPTCHA ausente** — Reason: recomendação complementar da regra `07`; rate limiting satisfaz o requisito mínimo anti-abuso e remove o bloqueador. Não isoladamente bloqueante.
- **CSP/HSTS em `next.config.ts`** — Reason: a regra `07` marca como "adicionar em produção" (pós Report-Only); não é regressão deste diff e não há sink de XSS explorável.
- **CVEs de dependências** — Reason: responsabilidade da camada SCA/`npm audit`.

---

## Conclusion

Todas as correções solicitadas foram aplicadas corretamente:

1. **Rate limiting** (bloqueador High) — implementado, aplicado antes do envio de e-mail, 5 req/IP/hora, HTTP 429. **Resolvido.**
2. **PII em logs** (Medium) — fallback agora seguro; produção falha explicitamente, dev loga só metadados. **Resolvido.**
3. **`max()` no schema** (Medium) — todos os limites presentes e corretos. **Resolvido.**
4. **Origin/CSRF** (Low) — permanece como risco aceito de baixíssimo impacto, com recomendação opcional.

As correções **não introduziram novas vulnerabilidades exploráveis** acima do threshold de confiança.

**VEREDICTO: APROVADO.**
