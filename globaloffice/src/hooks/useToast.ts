import { useState, useCallback } from "react";

interface ToastState {
  type: "success" | "error";
  msg: string;
}

export function useToast() {
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback((type: "success" | "error", msg: string) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 3500);
  }, []);

  return { toast, showToast };
}
