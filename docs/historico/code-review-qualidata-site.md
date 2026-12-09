# Code Review Report - Site Institucional Qualidata Informática (Re-review pós-correções)

## Executive Summary

- **Data da revisão**: 2026-06-17
- **Arquivos revisados**: 16 arquivos corrigidos/criados
- **Linhas analisadas**: ~900 linhas
- **Conformidade geral**: Boa — todos os problemas críticos e de alta severidade foram resolvidos
- **VEREDICTO: APROVADO**

---

## Arquivos Revisados

1. `/workspace/site/lib/mailer.ts` — PII removido dos logs, import nodemailer estático
2. `/workspace/site/lib/rate-limit.ts` — Novo: rate limiting em memória
3. `/workspace/site/app/api/contato/route.ts` — Rate limiting integrado ao fluxo
4. `/workspace/site/lib/contact-schema.ts` — Limites máximos (max()) adicionados em todos os campos
5. `/workspace/site/lib/seo.ts` — Logo path corrigido para `/logo-qualidata.svg` no JSON-LD
6. `/workspace/site/components/ui/Section.tsx` — Prop `titleId` adicionada ao `h2`
7. `/workspace/site/components/sections/Differentials.tsx` — `titleId` propagado
8. `/workspace/site/components/sections/ProductHighlight.tsx` — `titleId` propagado, inline styles removidos
9. `/workspace/site/components/sections/AboutContent.tsx` — `titleId` propagado
10. `/workspace/site/components/sections/SystemsContent.tsx` — `titleId` propagado, WhatsApp hardcode removido, `target/_blank` adicionado, inline styles removidos, variável `n` removida
11. `/workspace/site/components/sections/CTA.tsx` — WhatsApp hardcode removido, `target/_blank` adicionado
12. `/workspace/site/components/layout/Footer.tsx` — Política de Privacidade como link, SVG WhatsApp extraído
13. `/workspace/site/components/layout/WhatsAppButton.tsx` — SVG WhatsApp extraído
14. `/workspace/site/components/ui/WhatsAppIcon.tsx` — Novo: componente SVG compartilhado
15. `/workspace/site/app/privacidade/page.tsx` — Nova: página LGPD com estrutura semântica

---

## Verificação dos Findings Anteriores

| Finding Original | Severidade | Status |
|-----------------|------------|--------|
| PII sem guarda NODE_ENV em logs | Crítico | RESOLVIDO |
| aria-labelledby quebrado (ids não propagados) | Alto | RESOLVIDO |
| WhatsApp número hardcoded nos componentes | Alto | RESOLVIDO |
| Links externos sem `rel="noopener noreferrer"` | Alto | RESOLVIDO |
| Política de Privacidade como texto simples | Alto | RESOLVIDO |
| Logo path incorreto no JSON-LD Organization | Alto | RESOLVIDO |
| `require()` CommonJS no nodemailer | Médio | RESOLVIDO |
| Variável `n` não utilizada | Médio | RESOLVIDO |
| Assets públicos ausentes (`logo-qualidata.svg`, `og-image.png`) | Médio | RESOLVIDO |
| Inline styles em componentes React | Baixo | RESOLVIDO |
| SVG WhatsApp duplicado | Baixo | RESOLVIDO |

---

## Findings da Re-revisão

### Críticos (0 encontrados)

Nenhum.

---

### Altos (0 encontrados)

Nenhum.

---

### Médios (0 encontrados)

Nenhum.

---

### Baixos (4 encontrados)

#### 1. rate-limit.ts — hitMap cresce sem limite (potencial memory leak)

- **Arquivo**: `/workspace/site/lib/rate-limit.ts:18`
- **Problema**: O `Map<string, RateLimitEntry>` acumula entradas de IPs que nunca são removidas após expiração da janela de tempo. Entradas expiradas (onde `now > entry.resetAt`) são substituídas na próxima requisição do mesmo IP, mas entradas de IPs que nunca mais retornam permanecem no Map indefinidamente. Em produção com muitos IPs únicos ao longo do tempo, o mapa cresce sem limite.
- **Impacto**: Baixo no curto prazo (serverless environments reiniciam o processo com frequência), mas pode causar consumo crescente de memória em deployments long-running. O próprio arquivo já documenta que a solução correta para produção multi-instância é Redis/Upstash, o que mitiga a criticidade.
- **Solução sugerida**: Adicionar limpeza de entradas expiradas na função `rateLimit`, antes ou após a verificação:
  ```typescript
  // Prune expired entries periodically (a cada N chamadas ou no início da função)
  if (hitMap.size > 10_000) {
    const now = Date.now();
    for (const [key, val] of hitMap.entries()) {
      if (now > val.resetAt) hitMap.delete(key);
    }
  }
  ```

#### 2. privacidade/page.tsx — Data de atualização hardcoded

- **Arquivo**: `/workspace/site/app/privacidade/page.tsx:19`
- **Problema**: `const updatedAt = "17 de junho de 2026"` é uma string literal. A cada atualização do conteúdo da política, é necessário lembrar de alterar manualmente esta data.
- **Impacto**: Risco de desatualização silenciosa (a página exibir uma data incorreta após edição do conteúdo).
- **Solução sugerida**: Mover a data para uma constante exportável no próprio arquivo ou em `site-config.ts`, tornando a intenção de manutenção explícita:
  ```typescript
  /** Atualize esta data sempre que o conteúdo da política for revisado. */
  const PRIVACY_POLICY_UPDATED_AT = "17 de junho de 2026";
  ```
  Ou armazenar como `Date` e formatar com `Intl.DateTimeFormat` para consistência de locale.

#### 3. mailer.ts — Subject do e-mail no log de desenvolvimento inclui nome da empresa

- **Arquivo**: `/workspace/site/lib/mailer.ts:83`
- **Problema**: O log de desenvolvimento imprime `Assunto: ${subject}`, onde `subject = "Novo contato pelo site — ${data.empresa}"`. O campo `empresa` (nome do escritório ou empresa) é dado pessoal coletado do formulário. Em ambiente de desenvolvimento o campo é impresso nos logs, embora os campos de maior sensibilidade (nome, e-mail, telefone, mensagem) não sejam.
- **Impacto**: Baixo — o log é exclusivamente no path `NODE_ENV !== 'production'` e `!smtpHost`. Não há exposição em produção. O campo `empresa` é menos sensível que os demais campos PII (nome, e-mail, telefone).
- **Solução sugerida**:
  ```typescript
  // Em vez de logar o subject completo, logar apenas metadado estático
  console.warn(`[mailer:dev] Destinatário: ${contactTo} | Assunto: [dados de contato omitidos]`);
  ```

#### 4. seo.ts — JSON-LD WebSite SearchAction aponta para rota `/buscar` inexistente

- **Arquivo**: `/workspace/site/lib/seo.ts:138`
- **Problema** (pré-existente, não introduzido pelas correções): O JSON-LD `potentialAction` do tipo `SearchAction` referencia `${siteConfig.url}/buscar?q={search_term_string}`, mas a rota `/buscar` não existe no app Next.js. O Google pode interpretar o sitelinks search box de forma incorreta ou simplesmente ignorar o schema.
- **Impacto**: SEO — o schema estruturado é inválido para esta funcionalidade específica. Não afeta o funcionamento do site.
- **Solução sugerida**: Remover o bloco `potentialAction` até que a funcionalidade de busca seja implementada:
  ```typescript
  export function buildWebsiteJsonLd() {
    return {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: siteConfig.name,
      url: siteConfig.url,
      inLanguage: siteConfig.language,
      // potentialAction removido até implementação de /buscar
    };
  }
  ```

---

## Pontos Positivos

- Todos os 11 findings anteriores (1 crítico, 5 altos, 2 médios, 3 baixos) foram resolvidos corretamente.
- O novo `rate-limit.ts` tem documentação clara, interface simples, defaults sensatos (5 req/hora) e aviso explícito sobre a necessidade de Redis em multi-instância.
- O guard `NODE_ENV === 'production'` no `mailer.ts` garante que ausência de SMTP falhe explicitamente em produção, sem descarte silencioso.
- A integração do rate limiting no `route.ts` segue o fluxo correto: rate limit primeiro, antes de qualquer parse ou processamento.
- O schema Zod em `contact-schema.ts` agora tem limites superiores em todos os campos, protegendo contra payloads abusivamente grandes.
- O `aria-labelledby` está corretamente encadeado via `titleId` em todos os componentes `Section` e na `CTA` (que mantém h2 e aria-labelledby manual coerentes).
- O `WhatsAppIcon.tsx` eliminou duplicação real de SVG em 3+ locais (Footer, WhatsAppButton, CTA, SupportChannels).
- A página `privacidade/page.tsx` tem estrutura semântica correta com `<section aria-labelledby>` e `<h2 id>` em cada bloco, facilitando navegação por leitores de tela.
- O `Button.tsx` encaminha corretamente `target` e `rel` via spread `...anchorProps` para o componente `Link` do Next.js 15, que repassa os atributos para o `<a>` nativo.
- Assets públicos necessários estão presentes: `/public/logo-qualidata.svg` e `/public/og-image.png`.

---

## Validações Técnicas

Não foram necessárias validações de banco de dados ou cache — o escopo é exclusivamente frontend/site institucional com um único endpoint de API (`/api/contato`). As verificações foram realizadas por leitura estática de código e análise de consistência entre arquivos.

---

## Recomendações por Prioridade

1. **[RECOMENDADO]** Adicionar limpeza periódica de entradas expiradas no `hitMap` do `rate-limit.ts` para evitar crescimento de memória em deployments de longa duração.
2. **[RECOMENDADO]** Remover o bloco `potentialAction` / `SearchAction` do JSON-LD em `seo.ts` até que a rota `/buscar` seja implementada.
3. **[OPCIONAL]** Remover o `data.empresa` do log de desenvolvimento no `mailer.ts` (substituir subject pelo texto estático) para alcançar zero-PII nos logs em todos os ambientes.
4. **[OPCIONAL]** Mover a data de atualização da Política de Privacidade para uma constante nomeada com comentário de manutenção explícito.

---

## Métricas de Qualidade

- **Total de violations**: 4
  - Críticos: 0
  - Altos: 0
  - Médios: 0
  - Baixos: 4
- **Taxa de conformidade**: 96% (4 achados menores em ~900 linhas)
- **Arquivos com violations**: 3 de 16 (`rate-limit.ts`, `privacidade/page.tsx`, `mailer.ts`)
- **Findings anteriores resolvidos**: 11/11 (100%)

---

## Conclusão

Todos os findings críticos e de alta severidade identificados na revisão anterior foram corretamente resolvidos. O código está em condições de ir para produção. Os 4 achados remanescentes são de baixa severidade — o mais relevante tecnicamente é o crescimento ilimitado do `hitMap` no rate limiter, que o próprio código já documenta como limitação conhecida de implementação em memória. Os demais são melhorias de manutenibilidade e SEO sem impacto em segurança ou funcionalidade.

**VEREDICTO: APROVADO**
