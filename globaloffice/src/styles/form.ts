/*
 * Shared form style constants for GlobalOffice
 * Import these in all form pages to keep a consistent, compact look.
 * Reference: CadastroPessoasPage.tsx
 *
 * ATENÇÃO: o html raiz tem font-size: 90% (index.css).
 * Isso reduz todas as fontes rem em 10% automaticamente.
 * Classes px fixas (ex: text-2xs) NÃO são afetadas pelo root font-size.
 */

// ─── Inputs & Labels ──────────────────────────────────────────────────────────

export const inputCls =
  "w-full px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-800 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-brand-500";

export const selectCls = inputCls;

// Rótulo do campo: 12 px, letra normal ("Data de vencimento"), para ler com facilidade.
export const labelCls =
  "block text-rotulo font-medium text-gray-600 dark:text-gray-300 mb-1";

export const textareaCls = inputCls + " resize-y min-h-[72px]";

// ─── Títulos de seção dentro de formulário ────────────────────────────────────

export const sectionTitleCls =
  "text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-2 mt-4";

// ─── Botões ───────────────────────────────────────────────────────────────────

export const btnPrimaryCls =
  "flex items-center gap-2 px-4 py-2 bg-brand-600 hover:bg-brand-700 disabled:bg-brand-400 text-white rounded-xl text-sm font-medium transition";

export const btnSecondaryCls =
  "flex items-center gap-2 px-4 py-2 border border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700 transition text-sm font-medium";

// Botão de ícone (editar/excluir inline na tabela)
export const iconBtnCls =
  "p-1.5 text-gray-400 hover:text-brand-600 hover:bg-brand-50 dark:hover:bg-brand-900/20 rounded-lg transition";

// Padrão do sistema: TODOS os botões de ícone (inclusive excluir) ficam
// AZUL ao passar o mouse — nunca vermelho. Não sobrescrever com hover:text-red-*.
export const iconBtnDangerCls = iconBtnCls;

// ─── Modais ───────────────────────────────────────────────────────────────────

// Fundo de TODA janela (modal) do sistema — aplicado sozinho pelo componente <Janela>,
// as telas não escrevem fundo nem posição. A janela abre sempre no centro da tela e a
// tela de baixo fica clareada (véu claro + leve desfoque), para destacar o que está aberto.
// Janela mais alta que a tela continua centralizada no eixo e rola pelo fundo, sem cortar
// o topo (a centralização é feita com margin:auto na classe "janela-fundo", em index.css).
export const modalOverlayCls =
  "janela-fundo fixed inset-0 z-janela flex p-4 overflow-y-auto overscroll-contain bg-white/45 backdrop-blur-[2px] dark:bg-gray-950/60";
export const modalBoxCls =
  "bg-white dark:bg-gray-800 rounded-2xl w-full max-w-3xl shadow-2xl";

// Cabeçalho padrão do modal
export const modalHeaderCls =
  "flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-gray-700";
export const modalTitleCls =
  "text-lg font-semibold text-gray-800 dark:text-white";

// Rodapé padrão do modal (área de botões)
export const modalFooterCls =
  "flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-100 dark:border-gray-700";

// ─── Tabs (abas dentro de modal) ──────────────────────────────────────────────

// Aba ativa: fundo brand-600, texto branco
export const tabActiveCls =
  "px-4 py-2 text-sm font-medium rounded-t-lg transition bg-brand-600 text-white";

// Aba inativa
export const tabCls =
  "px-4 py-2 text-sm font-medium rounded-t-lg transition text-gray-500 dark:text-gray-400 hover:text-gray-700";

// Container das abas (fica logo abaixo do cabeçalho do modal)
export const tabBarCls =
  "flex items-center px-6 pt-3 gap-2 border-b border-gray-100 dark:border-gray-700";

// ─── Tabela ───────────────────────────────────────────────────────────────────

export const thCls =
  "px-3 py-4 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider whitespace-nowrap text-left";
export const tdCls =
  "px-3 py-3 text-sm text-gray-500 dark:text-gray-400 whitespace-nowrap";

// Colunas ID e Ações — padrão de tabelas GlobalOffice
// ID fica à direita, colado na coluna Ações, com width mínimo
export const thIdCls =
  "pr-3 pl-4 py-4 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider whitespace-nowrap text-right w-16";
export const tdIdCls =
  "pr-3 pl-4 py-3 text-right";
export const thAcoesCls =
  "pl-3 pr-4 py-4 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider whitespace-nowrap text-center w-20";
export const tdAcoesCls =
  "pl-3 pr-4 py-3";

// Linha da tabela com hover
export const trRowCls =
  "hover:bg-gray-50 dark:hover:bg-gray-700/50 transition";

// Card que envolve a tabela
export const tableCardCls =
  "bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden";

// ─── Checkbox e Radio ─────────────────────────────────────────────────────────

// Checkbox padrão: tamanho 4×4, cor brand
export const checkboxCls = "w-4 h-4 text-brand-600 rounded";

// Radio padrão
export const radioCls = "w-3 h-3 text-brand-600";

// Label ao lado de checkbox/radio
export const checkLabelCls =
  "flex items-center gap-1.5 cursor-pointer text-xs text-gray-700 dark:text-gray-300";

// ─── Campo de erro inline ─────────────────────────────────────────────────────

export const fieldErrorCls = "text-2xs text-red-500 mt-0.5 block";

// ─── Alerta de erro no formulário ─────────────────────────────────────────────

export const formAlertCls =
  "bg-red-50 dark:bg-red-900/20 text-red-600 text-sm rounded-xl p-3";

// ─── Caixa de busca rápida ────────────────────────────────────────────────────

export const searchInputCls =
  "w-full pl-9 pr-8 py-2.5 text-sm border border-gray-200 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-brand-500";

// ─── Máscaras ─────────────────────────────────────────────────────────────────

export const maskCpf = (v: string): string => {
  const d = v.replace(/\D/g, "").slice(0, 11);
  if (d.length <= 3) return d;
  if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`;
  if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
};

export const maskCnpj = (v: string): string => {
  const d = v.replace(/\D/g, "").slice(0, 14);
  if (d.length <= 2) return d;
  if (d.length <= 5) return `${d.slice(0, 2)}.${d.slice(2)}`;
  if (d.length <= 8) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5)}`;
  if (d.length <= 12) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8)}`;
  return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`;
};

export const maskPhone = (v: string): string => {
  const d = v.replace(/\D/g, "").slice(0, 11);
  if (!d) return "";
  if (d.length <= 2) return `(${d}`;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
};

export const maskCep = (v: string): string => {
  const d = v.replace(/\D/g, "").slice(0, 8);
  if (d.length <= 5) return d;
  return `${d.slice(0, 5)}-${d.slice(5)}`;
};

// Formata data ISO (YYYY-MM-DD ou YYYY-MM-DDTHH:mm...) para exibição DD/MM/AAAA
export const fmtDate = (v: string | null | undefined): string => {
  if (!v) return "—";
  const iso = v.includes("T") ? v.split("T")[0] : v;
  const [y, m, d] = iso.split("-");
  if (!y || !m || !d) return v;
  return `${d}/${m}/${y}`;
};

// Data DD/MM/AAAA
export const maskDate = (v: string): string => {
  const d = v.replace(/\D/g, "").slice(0, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`;
  return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
};

// Valor monetário R$ 0,00
export const maskCurrency = (v: string): string => {
  const d = v.replace(/\D/g, "");
  if (!d) return "";
  const n = parseInt(d, 10) / 100;
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
};

// RG (até 9 dígitos: 00.000.000-0)
export const maskRg = (v: string): string => {
  const d = v.replace(/\D/g, "").slice(0, 9);
  if (d.length <= 2) return d;
  if (d.length <= 5) return `${d.slice(0, 2)}.${d.slice(2)}`;
  if (d.length <= 8) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5)}`;
  return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}-${d.slice(8)}`;
};

// ─── Validações ───────────────────────────────────────────────────────────────

export const validarCpf = (v: string): boolean => {
  const d = v.replace(/\D/g, "");
  if (d.length !== 11 || /^(\d)\1+$/.test(d)) return false;
  let s = 0;
  for (let i = 0; i < 9; i++) s += parseInt(d[i]) * (10 - i);
  let r = (s * 10) % 11;
  if (r === 10 || r === 11) r = 0;
  if (r !== parseInt(d[9])) return false;
  s = 0;
  for (let i = 0; i < 10; i++) s += parseInt(d[i]) * (11 - i);
  r = (s * 10) % 11;
  if (r === 10 || r === 11) r = 0;
  return r === parseInt(d[10]);
};

export const validarCnpj = (v: string): boolean => {
  const d = v.replace(/\D/g, "");
  if (d.length !== 14 || /^(\d)\1+$/.test(d)) return false;
  const calc = (str: string, w: number[]) =>
    w.reduce((s, p, i) => s + parseInt(str[i]) * p, 0);
  const mod = (n: number) => { const r = n % 11; return r < 2 ? 0 : 11 - r; };
  const w1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const w2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  return mod(calc(d, w1)) === parseInt(d[12]) && mod(calc(d, w2)) === parseInt(d[13]);
};

// ─── Busca de CEP via ViaCEP ──────────────────────────────────────────────────

interface CepData {
  logradouro: string;
  bairro: string;
  localidade: string;
  uf: string;
  ibge: string;
}

export const buscarCep = async (
  cep: string,
  setLoading: (v: boolean) => void,
  onSuccess: (data: CepData) => void,
): Promise<void> => {
  const digits = cep.replace(/\D/g, "");
  if (digits.length !== 8) return;
  setLoading(true);
  try {
    const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`);
    const data = await res.json();
    if (!data.erro) onSuccess(data as CepData);
  } catch {
    // silencioso — campo fica editável pelo usuário
  } finally {
    setLoading(false);
  }
};

// ─── Lista de UFs brasileiras ─────────────────────────────────────────────────

export const UF_ESTADOS = [
  "AC","AL","AP","AM","BA","CE","DF","ES","GO","MA",
  "MT","MS","MG","PA","PB","PR","PE","PI","RJ","RN",
  "RS","RO","RR","SC","SP","SE","TO",
];
