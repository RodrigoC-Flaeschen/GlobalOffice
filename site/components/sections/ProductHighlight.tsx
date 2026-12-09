/**
 * Seção de destaque do produto Global Office Web.
 * Usada na Home para apresentar o sistema principal da Qualidata.
 */

import { Button } from "@/components/ui/Button";
import { Section } from "@/components/ui/Section";
import { globalOfficeFeatures } from "@/lib/content/systems";

export function ProductHighlight() {
  // Exibe apenas as primeiras 6 funcionalidades na Home
  const featuredItems = globalOfficeFeatures.slice(0, 6);

  return (
    <Section
      id="produto"
      titleId="produto-title"
      className="bg-brand-900/50"
      eyebrow="Nosso Sistema"
      title="Global Office Web"
      description="O sistema jurídico completo para escritórios de advocacia e departamentos jurídicos. Tudo que você precisa em um único ambiente integrado."
      aria-labelledby="produto-title"
    >
      <div className="mt-4 grid gap-10 lg:grid-cols-2 lg:items-center">

        {/* Coluna esquerda — funcionalidades */}
        <div>
          <ul className="grid gap-3 sm:grid-cols-2">
            {featuredItems.map((feature) => (
              <li
                key={feature.id}
                className="flex items-start gap-3 rounded-lg border border-white/8 bg-white/3 p-3"
              >
                <span
                  aria-hidden="true"
                  className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-500/20 text-brand-400"
                >
                  <svg className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                  </svg>
                </span>
                <div>
                  <p className="text-sm font-medium text-white">{feature.title}</p>
                  <p className="mt-0.5 text-xs text-slate-400">{feature.description}</p>
                </div>
              </li>
            ))}
          </ul>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button href="/contato">Solicitar Demonstração</Button>
            <Button variant="secondary" href="/sistemas">
              Ver todas as funcionalidades
            </Button>
          </div>
        </div>

        {/* Coluna direita — mockup placeholder */}
        <div className="relative">
          <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-brand-800/30 to-brand-950/60 p-2 shadow-xl shadow-brand-950/60">
            <div
              role="img"
              aria-label="Interface do Global Office Web — sistema de gestão jurídica"
              className="flex flex-col gap-3 rounded-xl border border-white/8 bg-brand-900/70 p-5 min-h-[280px]"
            >
              {/* Barra de navegação mockup */}
              <div className="flex items-center gap-2">
                <div className="h-2 w-2 rounded-full bg-brand-400" aria-hidden="true" />
                <div className="h-4 flex-1 rounded bg-white/5" aria-hidden="true" />
              </div>
              {/* Conteúdo mockup */}
              <div className="grid grid-cols-3 gap-2">
                {["Processos", "Audiências", "Finanças"].map((label) => (
                  <div key={label} className="rounded-lg border border-white/10 bg-white/5 p-3">
                    <div className="h-5 w-10 rounded bg-brand-500/30" aria-hidden="true" />
                    <p className="mt-1.5 text-xs text-slate-500">{label}</p>
                  </div>
                ))}
              </div>
              <div className="flex-1 rounded-lg border border-white/8 bg-white/3 p-3">
                <div className="space-y-2">
                  {(["w-[85%]", "w-[60%]", "w-[40%]", "w-[70%]", "w-[50%]"] as const).map((widthClass, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <div className="h-2 w-2 rounded-full bg-brand-400/60 shrink-0" aria-hidden="true" />
                      <div
                        className={`h-2.5 rounded-full bg-white/10 ${widthClass}`}
                        aria-hidden="true"
                      />
                    </div>
                  ))}
                </div>
              </div>
              <p className="text-center text-xs text-slate-600">
                Global Office Web — Visualização ilustrativa
              </p>
            </div>
          </div>

          {/* Badge de destaque */}
          <div className="absolute -right-3 -top-3 rounded-full border border-brand-400/30 bg-brand-500 px-3 py-1 text-xs font-semibold text-white shadow-lg">
            Sistema completo
          </div>
        </div>
      </div>
    </Section>
  );
}
