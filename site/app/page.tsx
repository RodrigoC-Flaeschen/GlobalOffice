import type { Metadata } from "next";
import { Hero } from "@/components/sections/Hero";
import { Differentials } from "@/components/sections/Differentials";
import { ProductHighlight } from "@/components/sections/ProductHighlight";
import { CTA } from "@/components/sections/CTA";
import { buildMetadata } from "@/lib/seo";
import { siteConfig } from "@/lib/site-config";

export const metadata: Metadata = buildMetadata({
  title: siteConfig.tagline,
  description:
    "Qualidata Informática — especialistas em sistema jurídico para escritórios de advocacia. Conheça o Global Office Web: gestão de processos, agenda, financeiro e muito mais.",
  path: "/",
  keywords: [
    "sistema jurídico",
    "software para advogados",
    "gestão de processos jurídicos",
    "Global Office Web",
    "software jurídico Brasília",
  ],
});

export default function HomePage() {
  return (
    <>
      <Hero />
      <Differentials />
      <ProductHighlight />
      <CTA />
    </>
  );
}
