# Architecture Document - Novo Site Institucional Qualidata Informática

## Overview

- **Feature**: Redesenho do site institucional da Qualidata Informática (nova identidade visual azul + branco, 4 páginas, formulário de contato por e-mail, WhatsApp flutuante, área do cliente externa).
- **Scope**: Frontend (Next.js App Router) + 1 Route Handler de backend (envio de e-mail).
- **Created**: 2026-06-17
- **Requirements file**: `./todo/feature-qualidata-site.md`
- **Stack existente**: Next.js 15.1.0 + React 19 + TailwindCSS 3.4 + TypeScript 5.7 (em `/workspace/site`, devmode na porta 8080).
- **Produção**: https://site-00dabb6d.devmania.ai

### Ponto de partida (estado atual do código)
O projeto hoje é um **template de landing page genérico ("Acme Inc.")**. Já existe a estrutura completa de App Router, design system e regras documentadas. O trabalho NÃO é começar do zero: é **rebrand + reorganização em multi-página + adicionar form/API/WhatsApp**, reaproveitando os primitivos existentes.

Arquivos-chave já existentes a reaproveitar:
- `app/layout.tsx` — layout root com SEO, JSON-LD, skip-link, analytics. (apenas ajustes)
- `app/page.tsx` — Home (será reescrita com seções da Qualidata).
- `components/ui/Button.tsx`, `Section.tsx`, `Container.tsx` — primitivos reutilizáveis (manter).
- `components/layout/Header.tsx`, `Footer.tsx` — rebrand de conteúdo.
- `components/sections/*` — Hero/Features/CTA/FAQ/HowItWorks: reaproveitar como base e reescrever conteúdo.
- `lib/site-config.ts` — **single source of truth da marca** (alterar para Qualidata).
- `lib/seo.ts` — builders de Metadata e JSON-LD (reaproveitar; ajustar keywords).
- `tailwind.config.ts` — paleta `brand` (rebalancear para azul marinho Qualidata).

---

## Project Rule References

As regras vivem em `/workspace/site/rules/`. Padrões aplicáveis a esta feature:

1. **Arquitetura e organização de pastas**
   - Source: `./rules/01-arquitetura-do-projeto.md`
   - Pontos-chave:
     - Separação por **intenção**: `components/ui` (primitivos), `components/layout`, `components/sections`.
     - `lib/site-config.ts` é a **única fonte da verdade** da marca — nunca duplicar strings.
     - Imports sempre via alias `@/`.
     - Rotas em `app/<rota>/page.tsx`; endpoints em `app/api/<rota>/route.ts`.
     - Caminhos rasos (máx. 3 níveis).
   - Como se aplica: Páginas Sobre/Sistemas/Contato vão em `app/sobre/`, `app/sistemas/`, `app/contato/`. O form e o WhatsApp são componentes novos em `components/`. Todo conteúdo de marca (telefone, e-mail, WhatsApp, URL Global Office Web) entra em `lib/site-config.ts`.

2. **Next.js App Router: server por padrão, client leaf**
   - Source: `./rules/02-nextjs-app-router-rules.md`
   - Pontos-chave:
     - Tudo é **server component** salvo `"use client"`.
     - Use `"use client"` apenas em folhas com estado/handlers/browser APIs.
     - **Toda** `page.tsx` exporta `metadata` via `buildMetadata()`.
     - Route Handlers em `app/api/.../route.ts` usando `NextResponse`; **validar body com schema**.
     - `Link` para navegação interna; `<a target="_blank" rel="noopener noreferrer">` para externo (Área do Cliente).
     - `next/image` obrigatório para imagens (mockups), com `width`/`height` ou `fill`.
   - Como se aplica: Apenas `ContactForm` e `WhatsAppButton` (e o menu mobile do Header) serão client components. Todas as páginas e demais seções permanecem server. A API de contato é um Route Handler validado.

3. **Componentes e Design System**
   - Source: `./rules/08-componentes-e-design-system.md`
   - Pontos-chave:
     - **Named exports**, props tipadas com `type`, spread `...rest`, `className` mergeável via `cn()`.
     - Hierarquia `ui → layout → sections` (sections importa de ui/layout, nunca o inverso).
     - Criar componente quando o padrão se repete 3+ vezes.
     - `forwardRef` para inputs; SVG decorativo com `aria-hidden`, semântico com `role="img"`.
   - Como se aplica: Criar `Input`, `Textarea`, `FormField` em `components/ui/`; `WhatsAppButton` em `components/layout/`; novas seções em `components/sections/`.

4. **Convenções Tailwind**
   - Source: `./rules/04-tailwind-styling-conventions.md`
   - Pontos-chave:
     - Tokens via `tailwind.config.ts`, não valores arbitrários. Mobile-first.
     - Usar `.container-section` (em `globals.css`) ou `<Container>`.
     - Projeto é **dark-only** — a paleta nova (azul marinho + branco) encaixa perfeitamente.
     - Classes condicionais sempre via `cn()`, nunca template strings soltas.
   - Como se aplica: A nova identidade (azul marinho `#0D1B3E`, acento `#1E6FD9`) é configurada na escala `brand` do Tailwind; nada de cores hardcoded nos componentes.

5. **SEO best practices**
   - Source: `./rules/03-seo-best-practices.md` + `lib/seo.ts`
   - Pontos-chave:
     - `buildMetadata({ title, description, path })` por página; canonical automático.
     - JSON-LD Organization/Website no layout root.
     - `sitemap.ts` e `robots.ts` dinâmicos já existem.
   - Como se aplica: Cada página define metadata com keywords-alvo ("sistema jurídico", "software para advogados", "gestão de processos jurídicos"). Adicionar as 4 rotas ao `sitemap.ts`.

6. **Segurança — Forms e API**
   - Source: `./rules/07-seguranca-headers-e-csp.md`
   - Pontos-chave:
     - **Validação no server** (zod/valibot) no Route Handler — nunca confiar no client.
     - Env privadas (SMTP) **sem** prefixo `NEXT_PUBLIC_`; sempre versionar `.env.example`.
     - Rate limit / honeypot recomendado em forms públicos; nunca logar PII.
     - Política de privacidade acessível no footer (LGPD).
   - Como se aplica: O endpoint `/api/contato` valida o payload, lê SMTP de env privadas, usa honeypot anti-spam e nunca expõe credenciais no client.

7. **Acessibilidade e Performance** (suporte)
   - Source: `./rules/05-acessibilidade-a11y.md`, `./rules/06-performance-e-core-web-vitals.md`
   - Como se aplica: form com `<label>` associado e `aria-invalid`/`aria-describedby` nos erros; mockups via `next/image` com `alt` significativo e `priority` só no above-the-fold; meta de carregamento < 3s (RNF).

---

## Technical Design

### Estratégia geral de roteamento

O site passa de **single-page** para **multi-página**. Header/Footer/WhatsApp são compartilhados por todas as páginas — portanto devem subir para o **layout root** (`app/layout.tsx`), eliminando a repetição que hoje existe em `app/page.tsx`.

| Rota | Arquivo | Tipo | Conteúdo |
|------|---------|------|----------|
| `/` | `app/page.tsx` | server | Home: Hero + 4 Diferenciais + Destaque Global Office Web + CTA |
| `/sobre` | `app/sobre/page.tsx` | server | História, missão, valores, dados institucionais |
| `/sistemas` | `app/sistemas/page.tsx` | server | Global Office Web (destaque + mockups) + placeholder outros sistemas |
| `/contato` | `app/contato/page.tsx` | server | Formulário de contato + canais de suporte |
| `/api/contato` | `app/api/contato/route.ts` | server (handler) | POST: valida e envia e-mail |
| Área do Cliente | (link externo no Header) | — | `https://www.globalofficeweb.com.br` em nova aba |

---

### Estrutura de Diretórios Completa

Legenda: **[NOVO]** criar, **[MOD]** modificar, **[OK]** manter como está.

```
site/
├── app/
│   ├── layout.tsx                      [MOD]  Inserir <Header/>, <Footer/>, <WhatsAppButton/> globais
│   ├── page.tsx                        [MOD]  Reescrever Home com seções Qualidata
│   ├── globals.css                     [OK]   (eventual ajuste de tokens de cor de base)
│   ├── error.tsx / not-found.tsx       [OK]
│   ├── sitemap.ts                      [MOD]  Adicionar /sobre, /sistemas, /contato
│   ├── robots.ts / manifest.ts         [OK]
│   ├── sobre/
│   │   └── page.tsx                    [NOVO] Página Sobre
│   ├── sistemas/
│   │   └── page.tsx                    [NOVO] Página Sistemas
│   ├── contato/
│   │   └── page.tsx                    [NOVO] Página Contato
│   └── api/
│       └── contato/
│           └── route.ts                [NOVO] Route Handler de e-mail (POST)
│
├── components/
│   ├── ui/
│   │   ├── Button.tsx                  [OK]
│   │   ├── Container.tsx               [OK]
│   │   ├── Section.tsx                 [OK]
│   │   ├── Input.tsx                   [NOVO] input/textarea reutilizável (forwardRef)
│   │   └── FormField.tsx              [NOVO] label + erro + a11y (aria-describedby)
│   ├── layout/
│   │   ├── Header.tsx                  [MOD]  Nav Qualidata + "Área do Cliente" externo + menu mobile
│   │   ├── Footer.tsx                  [MOD]  Contatos Qualidata + links de páginas + privacidade
│   │   └── WhatsAppButton.tsx          [NOVO] Botão flutuante fixo ("use client" opcional)
│   ├── sections/
│   │   ├── Hero.tsx                    [MOD]  Slogan Qualidata + mockup
│   │   ├── Differentials.tsx           [NOVO] 4 diferenciais (substitui/usa Features)
│   │   ├── ProductHighlight.tsx        [NOVO] Destaque Global Office Web (Home + base de /sistemas)
│   │   ├── CTA.tsx                     [MOD]  "Solicitar demonstração" → /contato
│   │   ├── AboutContent.tsx            [NOVO] Conteúdo institucional da /sobre
│   │   ├── SystemsContent.tsx          [NOVO] Funcionalidades + mockups + placeholder
│   │   ├── ContactForm.tsx             [NOVO] "use client" — form + fetch /api/contato
│   │   ├── SupportChannels.tsx         [NOVO] Telefone/WhatsApp/e-mail da /contato
│   │   ├── Features.tsx / HowItWorks.tsx / FAQ.tsx   [OK/remover]  Reaproveitar ou remover do bundle
│   └── analytics/                      [OK]
│
├── lib/
│   ├── site-config.ts                  [MOD]  Marca Qualidata (nome, contatos, WhatsApp, URLs)
│   ├── seo.ts                          [MOD]  Keywords jurídicas; logo path
│   ├── content/                        [NOVO] (opcional) dados estruturados de conteúdo
│   │   ├── differentials.ts            [NOVO] os 4 diferenciais
│   │   ├── systems.ts                  [NOVO] features do Global Office Web
│   │   └── nav.ts                      [NOVO] itens de navegação (Header/Footer)
│   ├── mailer.ts                       [NOVO] wrapper de envio (Nodemailer ou Resend)
│   ├── contact-schema.ts               [NOVO] schema de validação do form (zod)
│   └── cn.ts                           [OK]
│
├── public/
│   ├── logo-qualidata.svg              [NOVO/placeholder]  Logo (cliente enviará depois)
│   ├── og-image.png                    [MOD]  OG com nova identidade
│   └── mockups/
│       └── global-office-dashboard.png [NOVO/placeholder]  Mockup do dashboard
│
├── tailwind.config.ts                  [MOD]  Paleta brand = azul marinho Qualidata
├── .env.example                        [MOD]  Vars SMTP/CONTACT_TO documentadas
└── package.json                        [MOD]  Adicionar nodemailer + zod
```

---

### Design de cada página

#### Página: Home (`app/page.tsx`)
Server component. Ordem das seções conforme requisitos:
1. `<Hero>` — slogan **"Soluções inteligentes para uma gestão jurídica mais eficiente."** + subheadline + CTAs ("Solicitar demonstração" → `/contato`, "Conhecer sistemas" → `/sistemas`) + mockup do dashboard (`next/image`).
2. `<Differentials>` — os 4 diferenciais (Foco em Resultados, Segurança e Confiança, Agilidade, Inteligência) em grid de cards (reusa o visual de `Features`).
3. `<ProductHighlight>` — bloco de destaque do Global Office Web com mini-mockup e link para `/sistemas`.
4. `<CTA>` — chamada final "Solicitar demonstração" → `/contato`.

Header, Footer e WhatsApp vêm do layout root (não repetir aqui).

`metadata`: title = slogan, keywords jurídicas, path `/`.

#### Página: Sobre (`app/sobre/page.tsx`)
Server component. Seção `<AboutContent>` com:
- História e missão da Qualidata (texto atualizado do site atual).
- Valores e diferenciais (pode reusar o componente de diferenciais).
- Dados institucionais.
`metadata`: title "Sobre a Qualidata", path `/sobre`.

#### Página: Sistemas (`app/sistemas/page.tsx`)
Server component. `<SystemsContent>` com:
- Destaque **Global Office Web**: descrição + lista de funcionalidades (gestão de processos, prazos, audiências, financeiro, relatórios).
- Mockups/telas do dashboard via `next/image` (`/public/mockups/...`, placeholder até receber do cliente).
- CTA "Solicitar demonstração" → `/contato`.
- Seção placeholder "Outros sistemas" (preparada para expansão futura).
`metadata`: title "Sistemas e Produtos — Global Office Web", path `/sistemas`.

#### Página: Contato (`app/contato/page.tsx`)
Server component que renderiza:
- `<ContactForm>` (**client leaf**) — único componente client da página.
- `<SupportChannels>` (server) — telefone, WhatsApp (link `wa.me`), e-mail comercial.
`metadata`: title "Contato e Suporte", path `/contato`.

---

### Componentes-chave

#### `WhatsAppButton` (`components/layout/WhatsAppButton.tsx`)
- Botão flutuante fixo `fixed bottom-5 right-5 z-50`, círculo verde com ícone SVG.
- `href` = `https://wa.me/5561985022112?text=<mensagem pré-definida URL-encoded>` (número do `siteConfig`).
- `target="_blank" rel="noopener noreferrer"`, `aria-label="Falar no WhatsApp"`.
- Pode ser **server component** (é só um link âncora). Marque `"use client"` apenas se adicionar animação/estado.
- Renderizado no layout root → aparece em todas as páginas (RF02).

#### `ContactForm` (`components/sections/ContactForm.tsx`) — `"use client"`
- Estado: `useState` para valores, `isSubmitting`, `status` ("idle" | "success" | "error"), `errors` por campo.
- Campos (todos obrigatórios): Nome completo, E-mail (validado), Telefone/WhatsApp, Empresa/Escritório, Mensagem.
- Campo **honeypot** oculto anti-spam (`website`, `tabIndex=-1`, `aria-hidden`).
- Validação client-side (bloqueia campos vazios + formato de e-mail) **e** revalidação server-side no handler.
- Submit: `fetch("/api/contato", { method: "POST", body: JSON.stringify(...) })`.
- Sucesso → mensagem de confirmação visual (RF01); erro → mensagem de retry.
- A11y: cada campo usa `<FormField>` com `<label htmlFor>`, `aria-invalid`, `aria-describedby` apontando para o texto de erro.

#### `Input` / `FormField` (`components/ui/`)
- `Input` com `forwardRef` (regra do design system), `className` mergeável via `cn()`.
- `FormField` encapsula label + controle + slot de erro acessível. Reusável (5 campos no form).

#### `Header` (rebrand + mobile)
- Logo Qualidata (placeholder SVG até receber). Nav: Home, Sobre, Sistemas, Contato.
- Botão **"Área do Cliente"** → `<a href="https://www.globalofficeweb.com.br" target="_blank" rel="noopener noreferrer">` (RF03).
- Menu hambúrguer em mobile → exige `"use client"` (estado de aberto/fechado). Manter o resto server, ou isolar o toggle num client leaf `MobileNav`.
- Itens de nav vêm de `lib/content/nav.ts`.

---

### Esquema de Cores Tailwind (a configurar em `tailwind.config.ts`)

A identidade pedida é **azul marinho escuro de fundo + branco + acento azul claro**. Mantemos a chave `brand` (já usada em todo o código: `bg-brand-600`, `ring-brand-400`, `selection:bg-brand-500/40` no layout). Rebalancear a escala para que:
- O **acento** (`#1E6FD9`, o azul do "Q") fique em `brand-500/600` (botões, links, eyebrows).
- O **fundo marinho** (`#0D1B3E`) seja a base escura do site.

Sugestão de escala:

```ts
// tailwind.config.ts → theme.extend.colors
colors: {
  brand: {
    50:  "#eaf2fd",
    100: "#cfe0fa",
    200: "#a3c4f5",
    300: "#6fa3ee",
    400: "#3f82e4",
    500: "#1E6FD9",   // acento principal (cor do "Q")
    600: "#1657b0",
    700: "#114690",
    800: "#0e3costify".replace, // (ver nota) ajustar para 0e3672
    900: "#0D1B3E",   // fundo marinho institucional
    950: "#081027",   // marinho mais profundo (seções/contraste)
  },
},
```

> Nota: a linha `800` acima contém um placeholder textual — definir `800: "#0e3672"`. Validar contraste WCAG AA (texto branco sobre `brand-900`/`brand-950`).

Estratégia de aplicação:
- **Fundo do `<body>`**: trocar `bg-slate-950` (em `app/layout.tsx`) por `bg-brand-950` ou um novo token de fundo; texto `text-slate-100`/`text-white`.
- **`themeColor`** em `siteConfig.themeColor` e `viewport`: usar `#0D1B3E`.
- Botões primários permanecem `bg-brand-600 hover:bg-brand-500` (já no `Button.tsx`) — passam a render o azul Qualidata automaticamente.
- Não introduzir cores hardcoded nos componentes (regra `04-tailwind`).

---

### Estratégia para a API Route de E-mail

**Arquivo**: `app/api/contato/route.ts` (POST).

Fluxo:
```
ContactForm (client)
   │  fetch POST /api/contato { nome, email, telefone, empresa, mensagem, website(honeypot) }
   ▼
route.ts (server)
   1. parse body (req.json())
   2. honeypot: se `website` preenchido → retorna 200 fake (descarta silenciosamente)
   3. valida com lib/contact-schema.ts (zod) → 400 se inválido (erros por campo)
   4. lib/mailer.ts envia e-mail para CONTACT_TO (comercial@qualidatainformatica.com.br)
      - reply-to = e-mail do visitante
      - assunto = "Novo contato pelo site — {empresa}"
   5. retorna NextResponse.json({ ok: true }) | { ok:false, errors } 
```

**Validação** (`lib/contact-schema.ts`, zod):
- `nome`: string min 2.
- `email`: `z.string().email()`.
- `telefone`: string min 8 (regex BR opcional).
- `empresa`: string min 2.
- `mensagem`: string min 5.
- `website` (honeypot): `z.string().max(0).optional()`.

**Envio** (`lib/mailer.ts`):
- Opção A (recomendada se houver SMTP): **Nodemailer** com `createTransport` lendo env privadas. Simples e sem dependência de SaaS.
- Opção B: **Resend** (`resend` SDK) se preferirem API HTTP — exige domínio verificado.
- O wrapper expõe `sendContactEmail(data)` e nunca é importado em client component.

**Variáveis de ambiente** (privadas, sem `NEXT_PUBLIC_`; documentar em `.env.example`):
```
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
SMTP_FROM="Site Qualidata <no-reply@qualidatainformatica.com.br>"
CONTACT_TO=comercial@qualidatainformatica.com.br
# (se usar Resend) RESEND_API_KEY=
```

**Segurança** (regra `07`):
- Validação server-side obrigatória (já no passo 3).
- Honeypot anti-spam; considerar rate limit por IP futuramente.
- Sem log de PII; em erro de SMTP logar apenas mensagem genérica.
- CSP/`connect-src 'self'` já cobre o fetch para `/api/contato`.

---

### Dados / Conteúdo por seção

Centralizar em `lib/site-config.ts` (marca) e `lib/content/*` (listas), evitando strings espalhadas (regra `01`).

`lib/site-config.ts` — alterar para:
- `name`: "Qualidata Informática"; `shortName`: "Qualidata".
- `tagline`: "Soluções inteligentes para uma gestão jurídica mais eficiente."
- `description`: institucional jurídico.
- `themeColor`: "#0D1B3E".
- `contact`: `{ email: "comercial@qualidatainformatica.com.br", phone: "+55 61 9 8502-2112", whatsapp: "5561985022112" }`.
- `links`: `{ clientArea: "https://www.globalofficeweb.com.br" }`.
- `keywords`: ["sistema jurídico", "software para advogados", "gestão de processos jurídicos", "software jurídico", "Global Office Web", ...].

`lib/content/differentials.ts` — array dos 4 diferenciais (título + descrição + ícone).
`lib/content/systems.ts` — funcionalidades do Global Office Web.
`lib/content/nav.ts` — itens de navegação compartilhados Header/Footer.

---

## Business Rules Implementation

1. **RF01 — Formulário de contato envia e-mail**
   - Onde: `app/api/contato/route.ts` + `lib/mailer.ts`.
   - Lógica: valida → envia para `CONTACT_TO` com reply-to do visitante.
   - Validação: zod no server (`lib/contact-schema.ts`) + validação client em `ContactForm`; campos vazios bloqueiam envio e mostram erro por campo (a11y).

2. **RF02 — WhatsApp fixo em todas as páginas**
   - Onde: `components/layout/WhatsAppButton.tsx`, renderizado no `app/layout.tsx`.
   - Lógica: link `wa.me/5561985022112` com mensagem pré-definida; fixo `bottom-right`, acessível em mobile.

3. **RF03 — Área do Cliente externa**
   - Onde: `Header.tsx` (e opcionalmente Footer).
   - Lógica: `<a>` externo para `globalofficeweb.com.br` em nova aba (`rel="noopener noreferrer"`).

4. **RF04 — Apresentação dos produtos / "Solicitar demonstração"**
   - Onde: `ProductHighlight.tsx` (Home) e `SystemsContent.tsx` (/sistemas).
   - Lógica: destaque do Global Office Web + mockups; botão "Solicitar demonstração" → `Link href="/contato"`.

5. **Identidade visual obrigatória**
   - Onde: `tailwind.config.ts` (escala `brand`), `app/layout.tsx` (fundo), `site-config.ts` (`themeColor`).
   - Validação: contraste WCAG AA (regra `05`).

6. **SEO**
   - Onde: cada `page.tsx` via `buildMetadata`, `app/sitemap.ts`, JSON-LD no layout.
   - Validação: keywords jurídicas presentes; canonical por rota.

---

## Data Flow (formulário de contato)

```
[Visitante preenche form em /contato]
        │
        ▼
[ContactForm (client)] --valida client-- fetch POST --> [/api/contato (route.ts)]
        │                                                      │
        │                                              1. parse body
        │                                              2. honeypot check
        │                                              3. zod validate
        │                                              4. mailer.sendContactEmail()
        │                                                      │
        │                                                      ▼
        │                                          [SMTP → comercial@qualidata...]
        │                                                      │
        ▼  status: success/error  <----- NextResponse.json -----┘
[Mensagem de confirmação ou erro na UI]
```

---

## Implementation Checklist

### Fundação (marca + tema)
- [ ] Atualizar `lib/site-config.ts` com dados da Qualidata (nome, contatos, WhatsApp, links, keywords).
- [ ] Rebalancear paleta `brand` em `tailwind.config.ts` (azul marinho + acento).
- [ ] Ajustar fundo/`themeColor` em `app/layout.tsx` e `viewport`.
- [ ] Adicionar logo placeholder em `public/logo-qualidata.svg`.

### Layout compartilhado
- [ ] Mover `<Header>`, `<Footer>`, `<WhatsAppButton>` para `app/layout.tsx`.
- [ ] Rebrand `Header.tsx` (nav + Área do Cliente externa + menu mobile client leaf).
- [ ] Rebrand `Footer.tsx` (contatos + links de páginas + privacidade).
- [ ] Criar `components/layout/WhatsAppButton.tsx`.
- [ ] Criar `lib/content/nav.ts`.

### Páginas
- [ ] Reescrever `app/page.tsx` (Hero, Differentials, ProductHighlight, CTA).
- [ ] Criar `app/sobre/page.tsx` + `AboutContent`.
- [ ] Criar `app/sistemas/page.tsx` + `SystemsContent` (mockups placeholder).
- [ ] Criar `app/contato/page.tsx` + `ContactForm` + `SupportChannels`.
- [ ] Criar seções: `Differentials`, `ProductHighlight` (+ ajustar `Hero`, `CTA`).
- [ ] Criar `lib/content/differentials.ts` e `systems.ts`.

### Formulário + API
- [ ] Adicionar deps: `nodemailer` (+ `@types/nodemailer`) e `zod`.
- [ ] Criar `lib/contact-schema.ts` (zod).
- [ ] Criar `lib/mailer.ts` (Nodemailer ou Resend).
- [ ] Criar `app/api/contato/route.ts` (POST, validação, honeypot, envio).
- [ ] Criar `components/ui/Input.tsx` e `FormField.tsx`.
- [ ] Implementar `ContactForm` ("use client") com estados e a11y.
- [ ] Atualizar `.env.example` com vars SMTP/CONTACT_TO.

### SEO + finalização
- [ ] `metadata` por página com keywords jurídicas.
- [ ] Adicionar rotas ao `app/sitemap.ts`.
- [ ] Adicionar OG image com nova identidade em `public/`.
- [ ] Verificar `npm run typecheck` e `npm run lint`.

### Testes
- [ ] Validar fluxo do form (sucesso, campos vazios, honeypot) — Playwright (regra `08`).
- [ ] Conferir responsividade mobile/tablet/desktop (RNF) e WhatsApp acessível no mobile.
- [ ] Lighthouse: carregamento < 3s, sem CLS de imagem.

---

## Ordem de Implementação Recomendada

1. **Fundação de marca/tema** — `site-config.ts` + paleta `brand` no Tailwind + fundo no layout. (Tudo abaixo já renderiza com a cor certa.)
2. **Layout compartilhado** — subir Header/Footer/WhatsApp para `layout.tsx` e rebrand; `nav.ts`. (Esqueleto navegável em todas as páginas.)
3. **Home** — reescrever `page.tsx` com Hero + Differentials + ProductHighlight + CTA. (Primeira página de impacto, valida a identidade.)
4. **Páginas estáticas** — `/sobre` e `/sistemas` com seus componentes de conteúdo e mockups placeholder.
5. **Formulário + API** — `Input`/`FormField`, `contact-schema`, `mailer`, `route.ts`, `ContactForm`, `/contato`, `.env.example`. (Funcionalidade crítica RF01.)
6. **SEO + sitemap + OG** — metadata por página, sitemap, imagem OG.
7. **QA** — typecheck, lint, responsividade, Lighthouse, teste E2E do form.

---

## Notes for Developer

- **NÃO comece do zero**: reaproveite os primitivos (`Button`, `Section`, `Container`, `cn`, `buildMetadata`). O esforço é rebrand + multi-página + form, não recriação.
- **`"use client"` minimalista** (regra `02`): só `ContactForm`, o toggle do menu mobile e (opcionalmente) o WhatsAppButton animado. Páginas e demais seções permanecem server.
- **Marca centralizada** (regra `01`): qualquer telefone/e-mail/URL vai em `lib/site-config.ts`. Não hardcode em JSX.
- **Logo e mockups são placeholders**: o cliente enviará os arquivos depois. Estruture os componentes para trocar o `src` da imagem sem refator.
- **Env privadas vs públicas** (regra `07`): SMTP/CONTACT_TO são privadas (sem `NEXT_PUBLIC_`). Validar e-mail no server, sempre.
- **`next/image` obrigatório** para os mockups, com `width`/`height` (build falha sem isso) e `priority` apenas no Hero.
- **Edge case do honeypot**: descartar silenciosamente (responder 200) para não sinalizar a bots que foram detectados.
- **WhatsApp number**: armazenar só dígitos no config (`5561985022112`) e o display formatado separadamente.
- **Decisão pendente**: Nodemailer (SMTP) vs Resend (HTTP). Confirmar com o time se há credenciais SMTP da Qualidata; caso contrário, Resend com domínio verificado é o caminho.
```
