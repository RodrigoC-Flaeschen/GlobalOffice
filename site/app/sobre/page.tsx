import type { Metadata } from "next";
import { AboutContent } from "@/components/sections/AboutContent";
import { CTA } from "@/components/sections/CTA";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "Sobre a Qualidata Informática",
  description:
    "Conheça a Qualidata Informática — empresa brasileira especializada em tecnologia jurídica. Desenvolvemos o Global Office Web para escritórios de advocacia e departamentos jurídicos.",
  path: "/sobre",
  keywords: [
    "Qualidata Informática",
    "empresa de tecnologia jurídica",
    "software jurídico brasileiro",
    "sistema para escritórios de advocacia",
    "gestão jurídica",
  ],
});

export default function SobrePage() {
  return (
    <>
      {/* Cabeçalho da página */}
      <div className="border-b border-white/5 bg-brand-900/50 py-16 text-center">
        <div className="container-section">
          <p className="text-xs font-semibold uppercase tracking-widest text-brand-400">
            Qualidata Informática
          </p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl heading-gradient">
            Sobre a empresa
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base text-slate-400">
            Tecnologia que organiza. Soluções que resolvem.
          </p>
        </div>
      </div>

      <AboutContent />
      <CTA />
    </>
  );
}
