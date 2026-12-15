import { useState } from "react";

interface ConfirmOptions {
  title?: string;
  message: string;
  confirmLabel?: string;
  variant?: "danger" | "warning" | "primary";
  /** Pode ser assíncrona: a janela mostra "Excluindo…" e trava os botões até terminar. */
  onConfirm: () => void | Promise<unknown>;
  onCancel?: () => void;
}

interface DialogState extends ConfirmOptions {
  open: boolean;
}

const CLOSED: DialogState = {
  open: false,
  message: "",
  onConfirm: () => {},
};

export function useConfirmDialog() {
  const [dialog, setDialog] = useState<DialogState>(CLOSED);

  const askConfirm = (options: ConfirmOptions) => {
    setDialog({ ...options, open: true });
  };

  const closeDialog = () => setDialog(CLOSED);

  return { dialog, askConfirm, closeDialog };
}
