/**
 * Seção dos 4 Diferenciais da Qualidata Informática.
 * Usada na Home e como base para a página /sobre.
 */

import { Section } from "@/components/ui/Section";
import { differentials } from "@/lib/content/differentials";

type IconName = "target" | "shield" | "bolt" | "chart";

function DifferentialIcon({ name }: { name: string }) {
  const icons: Record<IconName, React.ReactNode> = {
    target: (
      <svg aria-hidden="true" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
        <circle cx="12" cy="12" r="10" />
        <circle cx="12" cy="12" r="6" />
        <circle cx="12" cy="12" r="2" />
      </svg>
    ),
    shield: (
      <svg aria-hidden="true" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
      </svg>
    ),
    bolt: (
      <svg aria-hidden="true" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 13.5l10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75z" />
      </svg>
    ),
    chart: (
      <svg aria-hidden="true" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z" />
      </svg>
    ),
  };

  return icons[name as IconName] ?? null;
}

export function Differentials() {
  return (
    <Section
      id="diferenciais"
      titleId="diferenciais-title"
      eyebrow="Por que a Qualidata"
      title="Diferenciais que fazem a diferença"
      description="Desenvolvemos soluções que realmente funcionam no ambiente jurídico, entendendo as necessidades únicas de escritórios e departamentos de advocacia."
      aria-labelledby="diferenciais-title"
    >
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {differentials.map((item) => (
          <article
            key={item.id}
            className="group rounded-2xl border border-white/10 bg-gradient-to-br from-brand-800/20 to-brand-900/40 p-6 transition-colors hover:border-brand-500/40 hover:bg-brand-800/30"
          >
            <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-xl bg-brand-500/20 text-brand-400 ring-1 ring-brand-500/30 group-hover:bg-brand-500/30">
              <DifferentialIcon name={item.icon} />
            </div>
            <h3 className="text-base font-semibold text-white">{item.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              {item.description}
            </p>
          </article>
        ))}
      </div>
    </Section>
  );
}
