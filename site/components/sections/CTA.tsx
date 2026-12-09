/**
 * Seção de chamada para ação final (CTA) da Qualidata Informática.
 * Direciona o visitante para solicitar uma demonstração.
 */

import { Button } from "@/components/ui/Button";
import { WhatsAppIcon } from "@/components/ui/WhatsAppIcon";
import { siteConfig } from "@/lib/site-config";

export function CTA() {
  return (
    <section
      id="cta"
      aria-labelledby="cta-title"
      className="relative isolate overflow-hidden py-20 sm:py-28"
    >
      <div className="container-section">
        <div className="relative mx-auto max-w-4xl overflow-hidden rounded-3xl border border-brand-500/20 bg-gradient-to-br from-brand-600/20 via-brand-800/15 to-brand-900/40 p-10 text-center shadow-2xl shadow-brand-950/60 sm:p-16">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 left-1/2 h-64 w-64 -translate-x-1/2 rounded-full bg-brand-500/30 blur-3xl"
          />

          <p className="text-xs font-semibold uppercase tracking-widest text-brand-400">
            Dê o próximo passo
          </p>

          <h2
            id="cta-title"
            className="mt-3 text-balance text-3xl font-bold tracking-tight sm:text-4xl heading-gradient"
          >
            Pronto para transformar a gestão do seu escritório?
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-balance text-base text-slate-300">
            Agende uma demonstração gratuita e veja como o Global Office Web pode
            organizar seus processos, prazos e finanças em um único sistema.
          </p>

          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Button size="lg" href="/contato">
              Solicitar Demonstração Gratuita
            </Button>
            <Button
              size="lg"
              variant="ghost"
              href={`https://wa.me/${siteConfig.contact.whatsapp}?text=${encodeURIComponent("Olá! Gostaria de agendar uma demonstração do Global Office Web.")}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <WhatsAppIcon className="h-4 w-4" />
              Falar no WhatsApp
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
