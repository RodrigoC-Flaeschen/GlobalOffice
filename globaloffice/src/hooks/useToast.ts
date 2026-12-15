import { useState, useCallback } from "react";
import type { TipoToast } from "../components/common/Toast";

interface ToastState {
  type: TipoToast;
  msg: string;
}

export function useToast() {
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback((type: TipoToast, msg: string) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 3500);
  }, []);

  return { toast, showToast };
}
