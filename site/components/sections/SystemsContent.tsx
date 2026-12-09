/**
 * Conteúdo da página /sistemas.
 * Apresenta o Global Office Web com todas as funcionalidades e CTA.
 */

import { Button } from "@/components/ui/Button";
import { Section } from "@/components/ui/Section";
import { globalOfficeFeatures } from "@/lib/content/systems";
import { siteConfig } from "@/lib/site-config";

function CheckIcon() {
  return (
    <svg
      aria-hidden="true"
      className="mt-0.5 h-4 w-4 shrink-0 text-brand-400"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      viewBox="0 0 24 24"
    >
      <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
    </svg>
  );
}

export function SystemsContent() {
  return (
    <>
      {/* Destaque principal */}
      <Section
        id="global-office-web"
        titleId="global-office-web-title"
        eyebrow="Sistema Principal"
        title="Global Office Web"
        description="O sistema jurídico mais completo para escritórios de advocacia, departamentos jurídicos e assessorias que buscam eficiência e controle total."
        aria-labelledby="global-office-web-title"
      >
        {/* Mockup visual */}
        <div className="mx-auto mb-12 max-w-4xl">
          <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-brand-800/30 to-brand-950/60 p-2 shadow-2xl shadow-brand-950/50">
            <div
              role="img"
              aria-label="Dashboard do Global Office Web — interface do sistema de gestão jurídica"
              className="rounded-xl border border-white/8 bg-brand-900/80 p-6"
            >
              <div className="mb-4 flex items-center gap-3">
                <div className="flex gap-1.5">
                  <div className="h-3 w-3 rounded-full bg-red-500/60" aria-hidden="true" />
                  <div className="h-3 w-3 rounded-full bg-yellow-500/60" aria-hidden="true" />
                  <div className="h-3 w-3 rounded-full bg-green-500/60" aria-hidden="true" />
                </div>
                <div className="flex-1 rounded-md bg-white/5 px-3 py-1 text-xs text-slate-500">
                  globalofficeweb.com.br — Gestão Jurídica
                </div>
              </div>
              {/* Grade de métricas simuladas */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  { label: "Processos Ativos", value: "248", accent: "text-brand-400" },
                  { label: "Audiências do Mês", value: "34", accent: "text-yellow-400" },
                  { label: "Prazos Críticos", value: "7", accent: "text-red-400" },
                  { label: "Novos Clientes", value: "12", accent: "text-green-400" },
                ].map((metric) => (
                  <div key={metric.label} className="rounded-lg border border-white/8 bg-white/5 p-3">
                    <p className={`text-2xl font-bold ${metric.accent}`}>{metric.value}</p>
                    <p className="mt-1 text-xs text-slate-500">{metric.label}</p>
                  </div>
                ))}
              </div>
              <div className="mt-3 grid grid-cols-3 gap-3">
                <div className="col-span-2 h-28 rounded-lg border border-white/8 bg-white/3 p-3">
                  <p className="text-xs text-slate-600 mb-2">Movimentações Recentes</p>
                  <div className="space-y-2">
                    {(["max-w-[70%]", "max-w-[50%]", "max-w-[85%]"] as const).map((maxWClass, i) => (
                      <div key={i} className="flex items-center gap-2">
                        <div className="h-1.5 w-1.5 rounded-full bg-brand-400" aria-hidden="true" />
                        <div className={`h-2 rounded-full bg-white/10 flex-1 ${maxWClass}`} aria-hidden="true" />
                      </div>
                    ))}
                  </div>
                </div>
                <div className="h-28 rounded-lg border border-white/8 bg-white/3 p-3">
                  <p className="text-xs text-slate-600 mb-2">Agenda</p>
                  <div className="space-y-1.5">
                    {[...Array(3)].map((_, i) => (
                      <div key={i} className="h-5 rounded bg-brand-500/20" aria-hidden="true" />
                    ))}
                  </div>
                </div>
              </div>
              <p className="mt-3 text-center text-xs text-slate-600">
                Interface ilustrativa — imagens reais disponíveis sob solicitação
              </p>
            </div>
          </div>
        </div>

        {/* CTA */}
        <div className="mb-12 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
          <Button size="lg" href="/contato">
            Solicitar Demonstração Gratuita
          </Button>
          <Button
            size="lg"
            variant="secondary"
            href={`https://wa.me/${siteConfig.contact.whatsapp}?text=${encodeURIComponent("Olá! Tenho interesse no Global Office Web. Poderia me dar mais informações?")}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            Falar com um especialista
          </Button>
        </div>
      </Section>

      {/* Grade de funcionalidades */}
      <Section
        id="funcionalidades"
        titleId="funcionalidades-title"
        className="bg-brand-900/40"
        eyebrow="Funcionalidades"
        title="Tudo o que seu escritório precisa"
        description="10 módulos integrados para cobrir todos os aspectos da gestão jurídica — de processos a finanças, documentos a relatórios."
        aria-labelledby="funcionalidades-title"
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {globalOfficeFeatures.map((feature) => (
            <article
              key={feature.id}
              className="flex gap-3 rounded-xl border border-white/8 bg-white/3 p-4 transition-colors hover:border-brand-500/30 hover:bg-brand-800/20"
            >
              <CheckIcon />
              <div>
                <h3 className="text-sm font-semibold text-white">{feature.title}</h3>
                <p className="mt-1 text-sm text-slate-400 leading-relaxed">{feature.description}</p>
              </div>
            </article>
          ))}
        </div>
      </Section>

      {/* Placeholder outros sistemas */}
      <Section
        id="outros-sistemas"
        titleId="outros-sistemas-title"
        eyebrow="Em breve"
        title="Outras soluções"
        description="A Qualidata está sempre evoluindo. Novas soluções para o mercado jurídico estão em desenvolvimento e serão anunciadas em breve."
        aria-labelledby="outros-sistemas-title"
      >
        <div className="flex justify-center">
          <div className="rounded-2xl border border-dashed border-white/15 bg-white/2 px-10 py-14 text-center max-w-lg">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-xl border border-white/10 bg-brand-800/30">
              <svg aria-hidden="true" className="h-7 w-7 text-brand-400" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
              </svg>
            </div>
            <h3 className="text-base font-semibold text-white">Novas soluções em desenvolvimento</h3>
            <p className="mt-2 text-sm text-slate-400">
              Fique atento às novidades. Entre em contato para saber o que está por vir.
            </p>
            <div className="mt-6">
              <Button variant="secondary" href="/contato" size="sm">
                Quero saber mais
              </Button>
            </div>
          </div>
        </div>
      </Section>
    </>
  );
}
