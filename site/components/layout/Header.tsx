/**
 * Header global da Qualidata Informática.
 * Server component — o estado do menu mobile é isolado no client leaf MobileNav.
 */

import Link from "next/link";
import Image from "next/image";
import { navItems } from "@/lib/content/nav";
import { siteConfig } from "@/lib/site-config";
import { MobileNav } from "./MobileNav";

export function Header() {
  return (
    <header className="sticky top-0 z-40 w-full border-b border-white/5 bg-brand-900/90 backdrop-blur supports-[backdrop-filter]:bg-brand-900/75">
      <nav
        aria-label="Navegação principal"
        className="relative container-section flex h-16 items-center justify-between"
      >
        {/* Logo */}
        <Link
          href="/"
          className="flex items-center gap-3 focus-visible:rounded-md"
          aria-label="Qualidata Informática — página inicial"
        >
          <Image
            src="/logo-qualidata.svg"
            alt="Qualidata Informática"
            width={200}
            height={40}
            priority
            className="h-9 w-auto"
          />
        </Link>

        {/* Nav desktop */}
        <ul className="hidden items-center gap-7 text-sm text-slate-300 md:flex">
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
        </ul>

        {/* Ações desktop */}
        <div className="hidden items-center gap-3 md:flex">
          <a
            href={siteConfig.links.clientArea}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 items-center rounded-md border border-brand-400/60 px-4 text-sm font-semibold text-brand-300 transition-colors hover:border-brand-300 hover:bg-brand-500/20 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          >
            Área do Cliente
            <svg
              aria-hidden="true"
              className="ml-1.5 h-3.5 w-3.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
              <polyline points="15 3 21 3 21 9" />
              <line x1="10" y1="14" x2="21" y2="3" />
            </svg>
          </a>
        </div>

        {/* Menu mobile (client leaf) */}
        <MobileNav />
      </nav>
    </header>
  );
}
