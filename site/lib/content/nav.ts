/**
 * Itens de navegação usados no Header e Footer.
 * Centralizado aqui para evitar duplicação entre os dois componentes.
 */

export type NavItem = {
  label: string;
  href: string;
  external?: boolean;
};

export const navItems: NavItem[] = [
  { label: "Início", href: "/" },
  { label: "Sobre", href: "/sobre" },
  { label: "Sistemas", href: "/sistemas" },
  { label: "Contato", href: "/contato" },
];
