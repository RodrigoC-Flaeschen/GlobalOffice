import React, { useEffect, useRef, useState } from "react";
import { AlertTriangle, X } from "lucide-react";
import { Janela } from "../ui/Janela";
import { Botao } from "../ui/Botao";
import { cn } from "../../utils";

interface ConfirmDialogProps {
  open: boolean;
  title?: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "danger" | "warning" | "primary";
  /** Texto do botão enquanto a ação roda. Padrão: o verbo no gerúndio ("Excluindo…"). */
  confirmingLabel?: string;
  /** Pode devolver uma Promise: a janela trava os botões até ela terminar. */
  onConfirm: () => void | Promise<unknown>;
  onCancel: () => void;
}

/** "Excluir" → "Excluindo…", "Finalizar" → "Finalizando…"; senão "Aguarde…". */
function rotuloAndamento(rotulo: string): string {
  const [verbo, ...resto] = rotulo.trim().split(/\s+/);
  const m = /^(.*)(ar|er|ir)$/i.exec(verbo);
  if (!m) return "Aguarde…";
  const fim = { ar: "ando", er: "endo", ir: "indo" }[m[2].toLowerCase() as "ar" | "er" | "ir"];
  return [m[1] + fim, ...resto].join(" ") + "…";
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title = "Confirmar exclusão",
  message,
  confirmLabel = "Excluir",
  cancelLabel = "Cancelar",
  variant = "danger",
  confirmingLabel,
  onConfirm,
  onCancel,
}) => {
  // Trava contra clique duplo: a ação roda uma vez só, mesmo antes de a tela redesenhar.
  const [ocupado, setOcupado] = useState(false);
  const rodando = useRef(false);
  const montado = useRef(true);
  useEffect(() => () => { montado.current = false; }, []);
  useEffect(() => {
    if (!open) { rodando.current = false; setOcupado(false); }
  }, [open]);

  if (!open) return null;

  const confirmar = async () => {
    if (rodando.current) return;
    rodando.current = true;
    setOcupado(true);
    try {
      await onConfirm();
    } finally {
      rodando.current = false;
      if (montado.current) setOcupado(false);
    }
  };
  const cancelar = () => { if (!rodando.current) onCancel(); };

  return (
    <Janela aoFechar={cancelar} className="fixed inset-0 bg-black/50 z-[9999999] flex items-center justify-center px-4">
      <div className="bg-white dark:bg-gray-800 rounded-2xl w-full max-w-sm shadow-xl animate-fade-in">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-gray-700">
          <div className="flex items-center gap-3">
            <div
              className={`w-9 h-9 rounded-full flex items-center justify-center ${
                variant === "danger"
                  ? "bg-red-100 dark:bg-red-900/30 text-red-600"
                  : variant === "warning"
                  ? "bg-yellow-100 dark:bg-yellow-900/30 text-yellow-600"
                  : "bg-brand-100 dark:bg-brand-900/30 text-brand-600"
              }`}
            >
              <AlertTriangle size={18} />
            </div>
            <h3 className="text-base font-semibold text-gray-800 dark:text-white">
              {title}
            </h3>
          </div>
          <button aria-label="Fechar"
            onClick={cancelar}
            disabled={ocupado}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition"
          >
            <X size={18} />
          </button>
        </div>
        <div className="px-6 py-4">
          <p className="text-sm text-gray-600 dark:text-gray-300">{message}</p>
        </div>
        <div className="flex gap-3 px-6 pb-6">
          {/* O cursor começa em "Cancelar": Enter por engano não exclui nada. */}
          <Botao variante="secundario" autoFocus onClick={cancelar} disabled={ocupado} className="flex-1 py-2.5">
            {cancelLabel}
          </Botao>
          <Botao
            variante={variant === "danger" ? "perigo" : "primario"}
            onClick={confirmar}
            carregando={ocupado}
            className={cn("flex-1 py-2.5", variant === "warning" && "bg-warning-500 hover:bg-warning-600")}
          >
            {ocupado ? confirmingLabel ?? rotuloAndamento(confirmLabel) : confirmLabel}
          </Botao>
        </div>
      </div>
    </Janela>
  );
};
