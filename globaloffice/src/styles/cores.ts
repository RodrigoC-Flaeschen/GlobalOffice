/*
 * Cores do tema para os lugares onde a classe do Tailwind não chega:
 * relatórios impressos (abertos numa janela nova, sem o CSS do sistema),
 * estilos calculados na hora (style={{ ... }}) e cores de categorias da agenda.
 *
 * Os valores são os mesmos das variáveis de index.css (@theme). Ao mudar uma cor lá,
 * mude aqui também. Nas telas, prefira sempre a classe do Tailwind (bg-brand-500...).
 */
export const cor = {
  // Azul da marca (logo Global Office)
  brand25: "#f4f8fe",
  brand50: "#eaf2fd",
  brand100: "#cfe0fa",
  brand200: "#a3c4f5",
  brand300: "#6fa3ee",
  brand400: "#3f82e4",
  brand500: "#1e6fd9",
  brand600: "#1657b0",
  brand700: "#114690",
  brand800: "#0e3672",
  brand900: "#0d1b3e",
  brand950: "#081027",

  // Cinzas
  gray50: "#f9fafb",
  gray100: "#f2f4f7",
  gray200: "#e4e7ec",
  gray300: "#d0d5dd",
  gray400: "#98a2b3",
  gray500: "#667085",
  gray700: "#344054",

  // Fundo do menu lateral (os logos do menu foram feitos para este fundo)
  menu: "#1e293b",

  // Situações
  success100: "#d1fadf",
  success300: "#6ce9a6",
  success500: "#12b76a",
  success600: "#039855",
  success700: "#027a48",
  success800: "#05603a",
  warning400: "#fdb022",
  warning700: "#b54708",
  error100: "#fee4e2",
  error300: "#fda29b",
  error500: "#f04438",
  error600: "#d92d20",
  error700: "#b42318",
  error800: "#912018",
  orange100: "#ffead5",
  orange500: "#fb6514",
  orange600: "#ec4a0a",
  orange700: "#c4320a",

  // Roxo (categoria "Compromisso" da agenda)
  purple100: "#ebe9fe",
  purple500: "#7a5af8",
  purple800: "#4a1fb8",
} satisfies Record<string, string>;

export type NomeCor = keyof typeof cor;
