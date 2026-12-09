/**
 * Botão flutuante do WhatsApp — fixo no canto inferior direito em todas as páginas.
 * Server component (é apenas um link âncora, sem estado).
 * Renderizado no layout root para aparecer em todas as páginas.
 */

import { siteConfig } from "@/lib/site-config";
import { WhatsAppIcon } from "@/components/ui/WhatsAppIcon";

export function WhatsAppButton() {
  const href = `https://wa.me/${siteConfig.contact.whatsapp}?text=${encodeURIComponent(
    siteConfig.contact.whatsappMessage
  )}`;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Falar no WhatsApp com a Qualidata Informática"
      className="fixed bottom-5 right-5 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-green-500 shadow-lg shadow-green-900/40 transition-transform hover:scale-110 hover:bg-green-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-400 focus-visible:ring-offset-2 focus-visible:ring-offset-brand-950"
    >
      <WhatsAppIcon className="h-7 w-7 text-white" />
    </a>
  );
}
