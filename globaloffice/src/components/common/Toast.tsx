import React from "react";
import { CheckCircle, AlertCircle, Info } from "lucide-react";

export type TipoToast = "success" | "error" | "info";

interface ToastProps {
  type: TipoToast;
  msg: string;
}

const CORES: Record<TipoToast, string> = {
  success: "bg-green-500",
  error: "bg-red-500",
  info: "bg-brand-600",
};

export const Toast: React.FC<ToastProps> = ({ type, msg }) => (
  <div
    role={type === "error" ? "alert" : "status"}
    className={`fixed bottom-6 right-6 z-[9999999] flex items-center gap-3 px-5 py-3 rounded-2xl shadow-xl text-white text-sm font-medium animate-fade-in transition-all ${CORES[type]}`}
  >
    {type === "success" ? <CheckCircle size={18} aria-hidden="true" /> : type === "error" ? <AlertCircle size={18} aria-hidden="true" /> : <Info size={18} aria-hidden="true" />}
    {msg}
  </div>
);
