/**
 * Canais de suporte e contato da Qualidata Informática.
 * Exibido na página /contato ao lado do formulário.
 */

import { siteConfig } from "@/lib/site-config";
import { WhatsAppIcon } from "@/components/ui/WhatsAppIcon";

export function SupportChannels() {
  const channels = [
    {
      id: "whatsapp",
      title: "WhatsApp",
      subtitle: "Resposta rápida",
      value: siteConfig.contact.whatsappDisplay,
      href: `https://wa.me/${siteConfig.contact.whatsapp}?text=${encodeURIComponent(siteConfig.contact.whatsappMessage)}`,
      external: true,
      icon: <WhatsAppIcon className="h-5 w-5" />,
      color: "text-green-400 bg-green-400/10",
    },
    {
      id: "email",
      title: "E-mail Comercial",
      subtitle: "Respondemos em até 24h",
      value: siteConfig.contact.email,
      href: `mailto:${siteConfig.contact.email}`,
      external: false,
      icon: (
        <svg aria-hidden="true" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75" />
        </svg>
      ),
      color: "text-brand-400 bg-brand-400/10",
    },
  ];

  return (
    <aside aria-label="Canais de contato">
      <h2 className="text-xl font-semibold text-white">Outros canais</h2>
      <p className="mt-2 text-sm text-slate-400">
        Prefere falar diretamente conosco? Escolha o canal mais conveniente.
      </p>

      <div className="mt-6 space-y-4">
        {channels.map((ch) => (
          <a
            key={ch.id}
            href={ch.href}
            target={ch.external ? "_blank" : undefined}
            rel={ch.external ? "noopener noreferrer" : undefined}
            className="flex items-start gap-4 rounded-xl border border-white/10 bg-white/3 p-4 transition-colors hover:border-brand-500/30 hover:bg-brand-800/20"
          >
            <span className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${ch.color}`}>
              {ch.icon}
            </span>
            <div>
              <p className="text-sm font-semibold text-white">{ch.title}</p>
              <p className="text-xs text-slate-500">{ch.subtitle}</p>
              <p className="mt-0.5 text-sm text-brand-300">{ch.value}</p>
            </div>
          </a>
        ))}
      </div>

      <div className="mt-8 rounded-xl border border-white/10 bg-brand-800/20 p-5">
        <h3 className="text-sm font-semibold text-white">Área do Cliente</h3>
        <p className="mt-1.5 text-sm text-slate-400">
          Já é cliente Qualidata? Acesse o Global Office Web diretamente.
        </p>
        <a
          href={siteConfig.links.clientArea}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 inline-flex items-center gap-2 rounded-md border border-brand-400/50 px-4 py-2 text-sm font-medium text-brand-300 transition-colors hover:bg-brand-500/20 hover:text-white"
        >
          Acessar o sistema
          <svg aria-hidden="true" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6M15 3h6v6M10 14L21 3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </a>
      </div>
    </aside>
  );
}
