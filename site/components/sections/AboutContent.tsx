/**
 * Conteúdo institucional da página /sobre.
 * Apresenta a história, missão e valores da Qualidata Informática.
 */

import { Section } from "@/components/ui/Section";
import { differentials } from "@/lib/content/differentials";

export function AboutContent() {
  return (
    <>
      {/* Quem somos */}
      <Section
        id="quem-somos"
        titleId="quem-somos-title"
        eyebrow="Quem somos"
        title="Tecnologia que organiza. Soluções que resolvem."
        align="left"
        aria-labelledby="quem-somos-title"
      >
        <div className="grid gap-10 lg:grid-cols-2 lg:items-start">
          <div className="space-y-4 text-base leading-relaxed text-slate-300">
            <p>
              A <strong className="text-white">Qualidata Informática</strong> é uma empresa
              brasileira especializada no desenvolvimento de tecnologia para o mercado jurídico.
              Nossa missão é oferecer ferramentas que simplificam e potencializam a gestão
              de escritórios de advocacia, departamentos jurídicos e assessorias.
            </p>
            <p>
              Nascemos com o propósito de resolver um problema real: a complexidade da
              gestão jurídica. Com o crescimento do volume de processos, prazos e exigências
              regulatórias, os profissionais do direito precisam de sistemas confiáveis,
              ágeis e intuitivos.
            </p>
            <p>
              Desenvolvemos o <strong className="text-white">Global Office Web</strong> —
              nosso sistema de gestão jurídica completo, acessível via navegador, que integra
              processos, agenda, finanças, documentos e muito mais em um único ambiente seguro
              e moderno.
            </p>
          </div>

          <div className="space-y-4 text-base leading-relaxed text-slate-300">
            <p>
              Atendemos escritórios de advocacia de todos os tamanhos, desde o advogado
              autônomo que precisa de organização e controle, até bancas de grande porte
              que gerenciam centenas de processos e equipes multidisciplinares.
            </p>
            <p>
              Nossa equipe é formada por profissionais apaixonados por tecnologia e com
              profundo conhecimento do ambiente jurídico, o que nos permite criar soluções
              verdadeiramente aderentes à realidade dos nossos clientes.
            </p>
            <p>
              Acreditamos que tecnologia bem aplicada não apenas organiza — ela transforma.
              Transformamos dados em decisões, processos em resultados e complexidade em
              simplicidade.
            </p>
          </div>
        </div>
      </Section>

      {/* Missão e Visão */}
      <Section
        id="missao"
        titleId="missao-title"
        className="bg-brand-900/40"
        eyebrow="Missão e Visão"
        title="O que nos move"
        aria-labelledby="missao-title"
      >
        <div className="grid gap-6 sm:grid-cols-3">
          {[
            {
              title: "Missão",
              description:
                "Desenvolver tecnologia jurídica inovadora que organize, automatize e potencialize o trabalho dos profissionais do direito, gerando mais eficiência e melhores resultados para seus clientes.",
              icon: (
                <svg aria-hidden="true" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15.59 14.37a6 6 0 01-5.84 7.38v-4.8m5.84-2.58a14.98 14.98 0 006.16-12.12A14.98 14.98 0 009.631 8.41m5.96 5.96a14.926 14.926 0 01-5.841 2.58m-.119-8.54a6 6 0 00-7.381 5.84h4.8m2.581-5.84a14.927 14.927 0 00-2.58 5.84m2.699 2.7c-.103.021-.207.041-.311.06a15.09 15.09 0 01-2.448-2.448 14.9 14.9 0 01.06-.312m-2.24 2.39a4.493 4.493 0 00-1.757 4.306 4.493 4.493 0 004.306-1.758M16.5 9a1.5 1.5 0 11-3 0 1.5 1.5 0 013 0z" />
                </svg>
              ),
            },
            {
              title: "Visão",
              description:
                "Ser reconhecida como a principal referência em tecnologia para gestão jurídica no Brasil, presente nos escritórios de advocacia e departamentos jurídicos que buscam excelência operacional.",
              icon: (
                <svg aria-hidden="true" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              ),
            },
            {
              title: "Propósito",
              description:
                "Simplificar a complexidade jurídica por meio da tecnologia, para que advogados e equipes possam focar no que realmente importa: defender seus clientes e construir carreiras de sucesso.",
              icon: (
                <svg aria-hidden="true" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 21a9.004 9.004 0 008.716-6.747M12 21a9.004 9.004 0 01-8.716-6.747M12 21c2.485 0 4.5-4.03 4.5-9S14.485 3 12 3m0 18c-2.485 0-4.5-4.03-4.5-9S9.515 3 12 3m0 0a8.997 8.997 0 017.843 4.582M12 3a8.997 8.997 0 00-7.843 4.582m15.686 0A11.953 11.953 0 0112 10.5c-2.998 0-5.74-1.1-7.843-2.918m15.686 0A8.959 8.959 0 0121 12c0 .778-.099 1.533-.284 2.253m0 0A17.919 17.919 0 0112 16.5c-3.162 0-6.133-.815-8.716-2.247m0 0A9.015 9.015 0 013 12c0-1.605.42-3.113 1.157-4.418" />
                </svg>
              ),
            },
          ].map((item) => (
            <div
              key={item.title}
              className="rounded-2xl border border-white/10 bg-brand-800/20 p-6"
            >
              <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-lg bg-brand-500/20 text-brand-400">
                {item.icon}
              </div>
              <h3 className="text-base font-semibold text-white">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">{item.description}</p>
            </div>
          ))}
        </div>
      </Section>

      {/* Valores — reutiliza os diferenciais */}
      <Section
        id="valores"
        titleId="valores-title"
        eyebrow="Nossos Valores"
        title="Os pilares que nos guiam"
        description="Nossos valores refletem o compromisso que temos com cada cliente e com o desenvolvimento de soluções que realmente fazem a diferença."
        aria-labelledby="valores-title"
      >
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {differentials.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-white/10 bg-brand-800/20 p-5"
            >
              <h3 className="text-sm font-semibold text-brand-300">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">{item.description}</p>
            </div>
          ))}
        </div>
      </Section>
    </>
  );
}
