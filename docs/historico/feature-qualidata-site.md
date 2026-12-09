# Novo Site Institucional — Qualidata Informática

**Status:** Pronto para desenvolvimento
**Prioridade:** Alta (urgente)
**Data de Criação:** 2026-06-17

---

## Resumo Executivo

Redesenho completo do site institucional da Qualidata Informática aplicando nova identidade visual (azul escuro + branco) e modernizando o conteúdo. O site deve atrair e converter novos clientes (escritórios de advocacia, departamentos jurídicos e assessorias), além de servir como ponto de entrada para clientes atuais acessarem o sistema Global Office Web.

---

## Contexto de Negócio

### Problema / Necessidade
O site atual (www.qualidatainformatica.com.br) não reflete a nova identidade visual da empresa nem a posição profissional que a Qualidata deseja transmitir ao mercado jurídico. É necessário modernizar a presença digital para atrair novos clientes e reforçar credibilidade.

### Objetivo de Negócio
- Atrair novos clientes nos segmentos: escritórios de advocacia, departamentos jurídicos de empresas e assessorias jurídicas
- Apresentar a empresa e seus produtos de forma profissional e moderna
- Converter visitantes em contatos comerciais via formulário e WhatsApp
- Modernizar a imagem da Qualidata com a nova identidade visual
- Servir como ponto de acesso para clientes atuais ao sistema Global Office Web

---

## Público-Alvo

### Persona 1: Advogado / Sócio de Escritório de Advocacia
- Profissional jurídico que gerencia equipe e processos, busca eficiência operacional
- Necessita de sistema confiável para gestão de processos, prazos e financeiro

### Persona 2: Gestor de Departamento Jurídico
- Responsável pela área jurídica de uma empresa média ou grande
- Busca ferramenta integrada para acompanhar processos e gerar relatórios

### Persona 3: Cliente Atual da Qualidata
- Usuário já contratante do Global Office Web
- Precisa de acesso rápido ao sistema e informações de suporte

---

## Páginas e Estrutura do Site

### Página 1: Home (Página Inicial)
- Cabeçalho com logo, menu de navegação e botão "Área do Cliente"
- Banner principal com slogan em destaque
- Seção com os 4 diferenciais da empresa
- Chamada para ação (solicitar demonstração ou entrar em contato)
- Botão flutuante de WhatsApp fixo em todas as páginas
- Rodapé com informações de contato

### Página 2: Sobre a Empresa (/sobre)
- História e missão da Qualidata Informática
- Valores e diferenciais
- Informações institucionais atualizadas

### Página 3: Produtos e Sistemas (/sistemas)
- **Global Office Web** — sistema jurídico principal (com destaque)
  - Descrição das funcionalidades principais
  - Mockups/telas do sistema (imagens do dashboard)
  - Chamada para solicitar demonstração
- Seção para outros sistemas (placeholder para expansão futura)

### Página 4: Contato e Suporte (/contato)
- Formulário de contato completo
- Informações de suporte (telefone, WhatsApp, e-mail)

### Área do Cliente (link externo no menu)
- Abre www.globalofficeweb.com.br em nova aba

---

## Requisitos Funcionais

### RF01 — Formulário de Contato
**Prioridade:** Must Have

**Campos:**
- Nome completo (obrigatório)
- E-mail (obrigatório, validado)
- Telefone / WhatsApp (obrigatório)
- Nome da empresa / escritório (obrigatório)
- Mensagem / assunto (obrigatório)

**Comportamento:**
- Ao enviar, envia e-mail para: comercial@qualidatainformatica.com.br
- Visitante recebe confirmação visual de envio
- Validação de todos os campos (campos vazios bloqueiam envio)

**Critérios de Aceitação:**
- Dado que um visitante preencheu todos os campos, Quando clica em "Enviar", Então o e-mail chega em comercial@qualidatainformatica.com.br
- Dado que um campo obrigatório está vazio, Quando clica em "Enviar", Então o sistema exibe erro no campo específico
- Dado que o formulário foi enviado com sucesso, Então o visitante vê uma mensagem de confirmação

### RF02 — Botão de WhatsApp Fixo
**Prioridade:** Must Have

- Número: +55 61 9 8502-2112
- Ícone visível no canto inferior direito em todas as páginas
- Ao clicar, abre conversa WhatsApp com mensagem pré-definida

### RF03 — Acesso à Área do Cliente
**Prioridade:** Must Have

- Item "Área do Cliente" no menu principal
- Abre www.globalofficeweb.com.br em nova aba

### RF04 — Apresentação dos Produtos
**Prioridade:** Must Have

- Página de sistemas com destaque para Global Office Web
- Mockup/screenshot do sistema
- Botão "Solicitar Demonstração" que leva ao formulário de contato

---

## Identidade Visual (OBRIGATÓRIO)

### Paleta de Cores
- **Fundo principal:** Azul marinho escuro — usar #0D1B3E ou similar
- **Textos e elementos:** Branco (#FFFFFF)
- **Destaque/acento:** Azul claro — usar #1E6FD9 ou similar (cor do símbolo Q no logo)
- **Hover/botões:** Variações dos azuis acima

### Logo
- Símbolo Q estilizado em azul claro + texto "QUALIDATA INFORMÁTICA"
- Tagline abaixo do logo: "Tecnologia que organiza. Soluções que resolvem."
- **IMPORTANTE:** O arquivo do logo ainda será enviado pelo cliente. Usar placeholder até o recebimento.

### Slogan Principal (Banner Home)
> **"Soluções inteligentes para uma gestão jurídica mais eficiente."**

### Seção dos 4 Diferenciais (Home — obrigatória)
1. **Foco em Resultados** — Soluções que geram produtividade real
2. **Segurança e Confiança** — Tecnologia avançada para proteger o que importa
3. **Agilidade** — Processos mais rápidos, decisões melhores
4. **Inteligência** — Informações estratégicas para você ir além

### Mockups do Sistema
- Usar imagens ilustrativas de dashboard jurídico na página de produtos e na home
- Referência: dashboard com métricas (processos ativos, audiências, prazos, pendências)

---

## Referência de Conteúdo

- Site atual: www.qualidatainformatica.com.br — aproveitar e atualizar textos existentes
- A Qualidata é desenvolvedora do sistema Global Office Web (www.globalofficeweb.com.br)
- Contato WhatsApp atual: +55 61 9 8502-2112
- E-mail comercial: comercial@qualidatainformatica.com.br

---

## Requisitos Não-Funcionais

### Responsividade
- Funcionar perfeitamente em celular, tablet e computador
- Botão WhatsApp especialmente acessível no celular

### Velocidade
- Páginas devem carregar em menos de 3 segundos

### Idioma
- Somente português (Brasil)

### SEO
- Meta tags otimizadas para: "sistema jurídico", "software para advogados", "gestão de processos jurídicos"

---

## Restrições e Limitações
- Sem blog ou área de notícias nesta versão
- Sem chat ao vivo (apenas WhatsApp e formulário)
- Sem outros idiomas
- Área do Cliente redireciona para Global Office Web (sem login próprio)

---

## Stack Tecnológica (Existente)
- Next.js 15 + React 19 + TailwindCSS 3 + TypeScript
- Site já estruturado em /workspace/site
- Serviço "site" já rodando via devmode (porta 8080)
- URL de produção: https://site-00dabb6d.devmania.ai

## Notas de Implementação
- O formulário de contato deve usar uma API route do Next.js para envio de e-mail (via Nodemailer ou similar)
- A variável de ambiente NEXT_PUBLIC_SITE_URL está disponível
- O projeto já tem estrutura de componentes em /workspace/site/components
- Verificar /workspace/site/app/sections para componentes de seção existentes
