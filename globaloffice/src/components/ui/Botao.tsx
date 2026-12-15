/*
 * Botão padrão do Global Office.
 *
 *   <Botao onClick={salvar} carregando={salvando} icone={<Save size={16} />}>Salvar</Botao>
 *   <Botao variante="secundario" onClick={fechar}>Cancelar</Botao>
 *   <Botao variante="perigo" onClick={excluir}>Excluir</Botao>
 *
 * `carregando` trava o botão e mostra o indicador, para não haver gravação duplicada
 * por clique duplo.
 */
import React from "react";
import { Loader2 } from "lucide-react";
import { btnPrimaryCls, btnSecondaryCls } from "../../styles/form";
import { cn } from "../../utils";

export type VarianteBotao = "primario" | "secundario" | "perigo" | "discreto";

const VARIANTES: Record<VarianteBotao, string> = {
  primario: btnPrimaryCls,
  secundario: btnSecondaryCls,
  perigo:
    "flex items-center gap-2 px-4 py-2 bg-error-600 hover:bg-error-700 disabled:bg-error-300 text-white rounded-xl text-sm font-medium transition",
  discreto:
    "flex items-center gap-2 px-3 py-2 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-xl text-sm font-medium transition",
};

export interface BotaoProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: VarianteBotao;
  /** Mostra o indicador e trava o botão enquanto a ação roda. */
  carregando?: boolean;
  icone?: React.ReactNode;
}

export function Botao({
  variante = "primario",
  carregando = false,
  icone,
  disabled,
  className = "",
  type = "button",
  children,
  ...resto
}: BotaoProps) {
  return (
    <button
      type={type}
      disabled={disabled || carregando}
      aria-busy={carregando || undefined}
      className={cn(VARIANTES[variante], "justify-center disabled:cursor-not-allowed", className)}
      {...resto}
    >
      {carregando ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : icone}
      {children}
    </button>
  );
}

export default Botao;
