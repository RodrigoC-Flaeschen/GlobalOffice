/**
 * Single source of truth para metadados e dados de marca da Qualidata Informática.
 * Importe daqui sempre que precisar de URL canônica, nome da marca,
 * contatos, links externos ou identificadores de SEO.
 * Evita strings espalhadas pelo código.
 */
// Usamos `||` (e não `??`) para também cair na default quando a env vier
// como string vazia — caso comum em Dockerfiles que declaram `ENV X=${ARG}`
// sem `--build-arg` correspondente.
export const siteConfig = {
  name: "Qualidata Informática",
  shortName: "Qualidata",
  url:
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
    "http://localhost:8080",
  description:
    "A Qualidata Informática é especialista em tecnologia jurídica. Desenvolvemos o Global Office Web — sistema completo de gestão para escritórios de advocacia, departamentos jurídicos e assessorias.",
  tagline: "Soluções inteligentes para uma gestão jurídica mais eficiente.",
  locale: process.env.NEXT_PUBLIC_DEFAULT_LOCALE || "pt_BR",
  language: "pt-BR",
  keywords: [
    "sistema jurídico",
    "software para advogados",
    "gestão de processos jurídicos",
    "software jurídico",
    "Global Office Web",
    "gestão de escritório de advocacia",
    "sistema para escritório de advocacia",
    "automação jurídica",
    "controle de processos",
    "agenda jurídica",
    "gestão financeira jurídica",
    "Qualidata Informática",
  ],
  authors: [{ name: "Qualidata Informática", url: "https://www.qualidatainformatica.com.br" }],
  creator: "Qualidata Informática",
  publisher: "Qualidata Informática",
  themeColor: "#0D1B3E",
  social: {
    twitter: "",
    linkedin: "",
    github: "",
  },
  contact: {
    email: "comercial@qualidatainformatica.com.br",
    phone: "+55 61 9 8502-2112",
    whatsapp: "5561985022112",
    whatsappDisplay: "+55 61 9 8502-2112",
    whatsappMessage:
      "Olá! Gostaria de saber mais sobre os sistemas da Qualidata Informática.",
  },
  links: {
    clientArea: "https://www.globalofficeweb.com.br",
    globalOfficeWeb: "https://www.globalofficeweb.com.br",
  },
  ogImage: "/og-image.png",
  analytics: {
    /** Measurement ID do GA4 (formato G-XXXXXXX). Vazio em dev/preview. */
    googleAnalyticsId: process.env.NEXT_PUBLIC_GA_ID ?? "",
    /** Container ID do GTM (formato GTM-XXXXXXX). Vazio em dev/preview. */
    googleTagManagerId: process.env.NEXT_PUBLIC_GTM_ID ?? "",
  },
} as const;

export type SiteConfig = typeof siteConfig;
