/**
 * Seção Hero da página Home da Qualidata Informática.
 * Exibe o slogan principal, subtítulo e CTAs de conversão.
 * Inclui mockup placeholder do dashboard Global Office Web.
 */

import { Button } from "@/components/ui/Button";
import { siteConfig } from "@/lib/site-config";

export function Hero() {
  return (
    <section
      id="hero"
      className="relative isolate overflow-hidden border-b border-white/5 pt-24 sm:pt-32 pb-16"
      aria-labelledby="hero-title"
    >
      {/* Fundo decorativo — não interativo */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-radial-fade"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-grid-pattern bg-[size:48px_48px] opacity-20 [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_70%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 left-1/2 -z-10 h-[600px] w-[600px] -translate-x-1/2 rounded-full bg-brand-500/20 blur-3xl animate-blob"
      />

      <div className="container-section">
        <div className="mx-auto max-w-3xl text-center">
          {/* Eyebrow badge */}
          <span className="inline-flex items-center gap-2 rounded-full border border-brand-400/30 bg-brand-500/10 px-4 py-1.5 text-xs font-medium text-brand-300">
            <span className="h-1.5 w-1.5 rounded-full bg-brand-400" aria-hidden="true" />
            Especialistas em tecnologia jurídica
          </span>

          <h1
            id="hero-title"
            className="mt-8 text-balance text-4xl font-bold leading-tight tracking-tight sm:text-5xl lg:text-6xl heading-gradient animate-fade-up"
          >
            {siteConfig.tagline}
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-balance text-base text-slate-300 sm:text-lg animate-fade-up [animation-delay:120ms]">
            O <strong className="text-white font-semibold">Global Office Web</strong> é o sistema completo
            para escritórios de advocacia, departamentos jurídicos e assessorias que buscam
            organização, controle e resultado.
          </p>

          <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row animate-fade-up [animation-delay:240ms]">
            <Button size="lg" href="/contato">
              Solicitar Demonstração
            </Button>
            <Button size="lg" variant="secondary" href="/sistemas">
              Conhecer Sistemas
            </Button>
          </div>
        </div>

        {/* Mockup placeholder do dashboard */}
        <div className="mx-auto mt-20 max-w-5xl animate-fade-in [animation-delay:400ms]">
          <div className="relative rounded-2xl border border-white/10 bg-gradient-to-br from-brand-800/30 to-brand-950/50 p-2 shadow-2xl shadow-brand-900/60 backdrop-blur">
            <div
              role="img"
              aria-label="Preview do dashboard Global Office Web — sistema de gestão jurídica"
              className="flex flex-col items-center justify-center gap-4 rounded-xl border border-white/10 bg-brand-900/80 p-8 text-center sm:h-96"
            >
              {/* Simulação visual de um dashboard */}
              <div className="w-full max-w-2xl">
                <div className="mb-4 flex items-center gap-3">
                  <div className="h-3 w-3 rounded-full bg-red-500/70" aria-hidden="true" />
                  <div className="h-3 w-3 rounded-full bg-yellow-500/70" aria-hidden="true" />
                  <div className="h-3 w-3 rounded-full bg-green-500/70" aria-hidden="true" />
                  <div className="ml-4 h-5 flex-1 rounded-md bg-white/5" aria-hidden="true" />
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[
                    { label: "Processos Ativos", value: "248", color: "text-brand-400" },
                    { label: "Audiências", value: "12", color: "text-yellow-400" },
                    { label: "Prazos Hoje", value: "5", color: "text-red-400" },
                    { label: "Pendências", value: "31", color: "text-slate-300" },
                  ].map((stat) => (
                    <div
                      key={stat.label}
                      className="rounded-lg border border-white/10 bg-white/5 p-3 text-left"
                    >
                      <p className={`text-xl font-bold ${stat.color}`}>{stat.value}</p>
                      <p className="mt-0.5 text-xs text-slate-500">{stat.label}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-3 grid grid-cols-3 gap-3">
                  <div className="col-span-2 h-24 rounded-lg border border-white/10 bg-white/5" aria-hidden="true" />
                  <div className="h-24 rounded-lg border border-white/10 bg-white/5" aria-hidden="true" />
                </div>
              </div>
              <p className="text-xs text-slate-600">
                Global Office Web — Dashboard de gestão jurídica (preview ilustrativo)
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
