import type { Metadata } from "next";
import { ContactForm } from "@/components/sections/ContactForm";
import { SupportChannels } from "@/components/sections/SupportChannels";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "Contato e Suporte",
  description:
    "Entre em contato com a Qualidata Informática. Solicite uma demonstração do Global Office Web ou tire dúvidas sobre nossos sistemas jurídicos.",
  path: "/contato",
  keywords: [
    "contato Qualidata",
    "demonstração sistema jurídico",
    "solicitar demo Global Office Web",
    "suporte sistema jurídico",
  ],
});

export default function ContatoPage() {
  return (
    <>
      {/* Cabeçalho da página */}
      <div className="border-b border-white/5 bg-brand-900/50 py-16 text-center">
        <div className="container-section">
          <p className="text-xs font-semibold uppercase tracking-widest text-brand-400">
            Fale conosco
          </p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl heading-gradient">
            Entre em Contato
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-base text-slate-400">
            Solicite uma demonstração gratuita ou tire suas dúvidas.
            Nossa equipe responde rapidamente.
          </p>
        </div>
      </div>

      <div className="py-16 sm:py-20">
        <div className="container-section">
          <div className="grid gap-12 lg:grid-cols-3">
            {/* Formulário — ocupa 2/3 da largura em desktop */}
            <div className="lg:col-span-2">
              <h2 className="mb-6 text-xl font-semibold text-white">
                Envie uma mensagem
              </h2>
              <ContactForm />
            </div>

            {/* Canais de suporte — 1/3 da largura */}
            <div>
              <SupportChannels />
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
