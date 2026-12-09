/**
 * Página de Política de Privacidade da Qualidata Informática.
 * Requisito legal LGPD — informa como os dados dos visitantes são tratados.
 */

import type { Metadata } from "next";
import { buildMetadata } from "@/lib/seo";
import { siteConfig } from "@/lib/site-config";

export const metadata: Metadata = buildMetadata({
  title: "Política de Privacidade",
  description:
    "Política de Privacidade da Qualidata Informática. Saiba como coletamos, usamos e protegemos seus dados pessoais em conformidade com a LGPD.",
  path: "/privacidade",
  noIndex: false,
});

export default function PrivacidadePage() {
  const updatedAt = "17 de junho de 2026";

  return (
    <div className="container-section py-20">
      <div className="mx-auto max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-widest text-brand-400">
          LGPD · Lei n.º 13.709/2018
        </p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight heading-gradient">
          Política de Privacidade
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          Última atualização: {updatedAt}
        </p>

        <div className="mt-10 space-y-8 text-base leading-relaxed text-slate-300">
          <section aria-labelledby="intro-title">
            <h2 id="intro-title" className="mb-3 text-lg font-semibold text-white">
              1. Introdução
            </h2>
            <p>
              A <strong className="text-white">Qualidata Informática</strong> respeita sua
              privacidade e está comprometida com a proteção dos seus dados pessoais, em
              conformidade com a Lei Geral de Proteção de Dados (LGPD — Lei n.º 13.709/2018).
              Esta Política descreve quais dados coletamos, como os utilizamos e quais são
              seus direitos como titular.
            </p>
          </section>

          <section aria-labelledby="coleta-title">
            <h2 id="coleta-title" className="mb-3 text-lg font-semibold text-white">
              2. Dados que coletamos
            </h2>
            <p>
              Ao preencher o formulário de contato neste site, coletamos os seguintes dados:
            </p>
            <ul className="mt-3 list-disc pl-6 space-y-1 text-slate-400">
              <li>Nome completo</li>
              <li>Endereço de e-mail</li>
              <li>Número de telefone / WhatsApp</li>
              <li>Nome do escritório ou empresa</li>
              <li>Mensagem enviada</li>
            </ul>
            <p className="mt-3">
              Não coletamos dados sensíveis, dados de crianças ou informações de pagamento
              neste site institucional.
            </p>
          </section>

          <section aria-labelledby="finalidade-title">
            <h2 id="finalidade-title" className="mb-3 text-lg font-semibold text-white">
              3. Finalidade e base legal
            </h2>
            <p>
              Os dados coletados são utilizados exclusivamente para:
            </p>
            <ul className="mt-3 list-disc pl-6 space-y-1 text-slate-400">
              <li>Responder à sua solicitação de contato ou demonstração</li>
              <li>Enviar informações sobre os produtos e serviços da Qualidata</li>
              <li>Melhorar o atendimento ao cliente</li>
            </ul>
            <p className="mt-3">
              A base legal para o tratamento é o <strong className="text-white">legítimo
              interesse</strong> (art. 7.º, IX da LGPD) e, quando aplicável, o
              <strong className="text-white"> consentimento</strong> do titular (art. 7.º, I).
            </p>
          </section>

          <section aria-labelledby="compartilhamento-title">
            <h2 id="compartilhamento-title" className="mb-3 text-lg font-semibold text-white">
              4. Compartilhamento de dados
            </h2>
            <p>
              Não vendemos, alugamos nem compartilhamos seus dados pessoais com terceiros
              para fins comerciais. Os dados podem ser acessados apenas por colaboradores
              da Qualidata Informática diretamente responsáveis pelo atendimento comercial.
            </p>
          </section>

          <section aria-labelledby="retencao-title">
            <h2 id="retencao-title" className="mb-3 text-lg font-semibold text-white">
              5. Retenção dos dados
            </h2>
            <p>
              Mantemos seus dados pelo tempo necessário para cumprir a finalidade para a
              qual foram coletados ou conforme exigido por obrigações legais. Após esse
              período, os dados são eliminados de forma segura.
            </p>
          </section>

          <section aria-labelledby="direitos-title">
            <h2 id="direitos-title" className="mb-3 text-lg font-semibold text-white">
              6. Seus direitos (LGPD)
            </h2>
            <p>
              Como titular dos dados, você tem o direito de:
            </p>
            <ul className="mt-3 list-disc pl-6 space-y-1 text-slate-400">
              <li>Confirmar a existência de tratamento dos seus dados</li>
              <li>Acessar seus dados</li>
              <li>Corrigir dados incompletos, inexatos ou desatualizados</li>
              <li>Solicitar a anonimização, bloqueio ou eliminação dos dados</li>
              <li>Revogar o consentimento a qualquer momento</li>
            </ul>
            <p className="mt-3">
              Para exercer qualquer um desses direitos, entre em contato conosco pelo
              e-mail{" "}
              <a
                href={`mailto:${siteConfig.contact.email}`}
                className="text-brand-300 underline underline-offset-2 hover:text-white"
              >
                {siteConfig.contact.email}
              </a>
              .
            </p>
          </section>

          <section aria-labelledby="seguranca-title">
            <h2 id="seguranca-title" className="mb-3 text-lg font-semibold text-white">
              7. Segurança
            </h2>
            <p>
              Adotamos medidas técnicas e organizacionais adequadas para proteger seus
              dados contra acesso não autorizado, perda, destruição ou divulgação indevida,
              em conformidade com as melhores práticas de segurança da informação.
            </p>
          </section>

          <section aria-labelledby="cookies-title">
            <h2 id="cookies-title" className="mb-3 text-lg font-semibold text-white">
              8. Cookies e analytics
            </h2>
            <p>
              Este site pode utilizar cookies e ferramentas de análise (como Google Analytics)
              para mensurar o tráfego e melhorar a experiência do usuário. Nenhum dado
              identificável é coletado por essas ferramentas sem seu consentimento.
            </p>
          </section>

          <section aria-labelledby="contato-dpo-title">
            <h2 id="contato-dpo-title" className="mb-3 text-lg font-semibold text-white">
              9. Contato
            </h2>
            <p>
              Em caso de dúvidas sobre esta Política ou sobre o tratamento dos seus dados,
              entre em contato com a Qualidata Informática:
            </p>
            <ul className="mt-3 list-none space-y-1 text-slate-400">
              <li>
                <strong className="text-white">E-mail: </strong>
                <a
                  href={`mailto:${siteConfig.contact.email}`}
                  className="text-brand-300 underline underline-offset-2 hover:text-white"
                >
                  {siteConfig.contact.email}
                </a>
              </li>
              <li>
                <strong className="text-white">WhatsApp: </strong>
                {siteConfig.contact.whatsappDisplay}
              </li>
            </ul>
          </section>

          <section aria-labelledby="atualizacoes-title">
            <h2 id="atualizacoes-title" className="mb-3 text-lg font-semibold text-white">
              10. Atualizações desta Política
            </h2>
            <p>
              Esta Política pode ser atualizada periodicamente para refletir mudanças em
              nossas práticas ou obrigações legais. A data da última atualização está
              indicada no topo desta página.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
