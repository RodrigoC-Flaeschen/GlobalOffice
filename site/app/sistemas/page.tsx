import type { Metadata } from "next";
import { SystemsContent } from "@/components/sections/SystemsContent";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "Sistemas e Produtos — Global Office Web",
  description:
    "Conheça o Global Office Web — sistema completo de gestão jurídica da Qualidata Informática. Gestão de processos, captura de publicações, agenda, financeiro, contratos e muito mais.",
  path: "/sistemas",
  keywords: [
    "Global Office Web",
    "sistema de gestão jurídica",
    "software para escritório de advocacia",
    "gestão de processos jurídicos",
    "sistema jurídico completo",
    "captura de publicações",
    "agenda jurídica",
  ],
});

export default function SistemasPage() {
  return (
    <>
      {/* Cabeçalho da página */}
      <div className="border-b border-white/5 bg-brand-900/50 py-16 text-center">
        <div className="container-section">
          <p className="text-xs font-semibold uppercase tracking-widest text-brand-400">
            Nossas Soluções
          </p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl heading-gradient">
            Sistemas e Produtos
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base text-slate-400">
            Soluções desenvolvidas especialmente para o mercado jurídico brasileiro.
          </p>
        </div>
      </div>

      <SystemsContent />
    </>
  );
}
