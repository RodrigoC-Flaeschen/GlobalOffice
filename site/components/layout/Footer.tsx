/**
 * Footer global da Qualidata Informática.
 * Exibe contatos, links de navegação e aviso de privacidade (LGPD).
 */

import Link from "next/link";
import Image from "next/image";
import { navItems } from "@/lib/content/nav";
import { siteConfig } from "@/lib/site-config";
import { WhatsAppIcon } from "@/components/ui/WhatsAppIcon";

export function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="border-t border-white/5 bg-brand-900">
      <div className="container-section py-14">
        <div className="grid gap-10 md:grid-cols-3">

          {/* Coluna 1 — Marca e descrição */}
          <div>
            <Link href="/" aria-label="Qualidata Informática — início">
              <Image
                src="/logo-qualidata.svg"
                alt="Qualidata Informática"
                width={180}
                height={36}
                className="h-8 w-auto"
              />
            </Link>
            <p className="mt-4 text-sm leading-relaxed text-slate-400">
              Tecnologia que organiza. Soluções que resolvem.
            </p>
            <p className="mt-3 text-sm text-slate-400">
              Especialistas em tecnologia jurídica para escritórios de advocacia,
              departamentos jurídicos e assessorias.
            </p>
          </div>

          {/* Coluna 2 — Navegação */}
          <div>
            <h3 className="text-sm font-semibold text-white">Páginas</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-400">
              {navItems.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="transition-colors hover:text-white"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
              <li>
                <a
                  href={siteConfig.links.clientArea}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="transition-colors hover:text-white"
                >
                  Área do Cliente ↗
                </a>
              </li>
            </ul>
          </div>

          {/* Coluna 3 — Contato */}
          <div>
            <h3 className="text-sm font-semibold text-white">Contato</h3>
            <ul className="mt-4 space-y-3 text-sm text-slate-400">
              <li>
                <a
                  href={`https://wa.me/${siteConfig.contact.whatsapp}?text=${encodeURIComponent(siteConfig.contact.whatsappMessage)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 transition-colors hover:text-white"
                  aria-label="Falar no WhatsApp"
                >
                  <WhatsAppIcon className="h-4 w-4 shrink-0 text-green-400" />
                  {siteConfig.contact.whatsappDisplay}
                </a>
              </li>
              <li>
                <a
                  href={`mailto:${siteConfig.contact.email}`}
                  className="inline-flex items-center gap-2 transition-colors hover:text-white"
                >
                  <svg aria-hidden="true" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75" />
                  </svg>
                  {siteConfig.contact.email}
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Linha inferior */}
        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-white/5 pt-8 text-xs text-slate-500 sm:flex-row sm:items-center">
          <p>
            © {currentYear} {siteConfig.name}. Todos os direitos reservados.
          </p>
          <div className="flex items-center gap-1 text-slate-600">
            <Link
              href="/privacidade"
              className="underline underline-offset-2 transition-colors hover:text-slate-400"
            >
              Política de Privacidade
            </Link>
            <span> · LGPD</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
