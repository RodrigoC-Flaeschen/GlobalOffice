import React from "react";
import { CheckCircle, AlertCircle } from "lucide-react";

interface ToastProps {
  type: "success" | "error";
  msg: string;
}

export const Toast: React.FC<ToastProps> = ({ type, msg }) => (
  <div
    className={`fixed bottom-6 right-6 z-[9999999] flex items-center gap-3 px-5 py-3 rounded-2xl shadow-xl text-white text-sm font-medium animate-fade-in transition-all ${
      type === "success" ? "bg-green-500" : "bg-red-500"
    }`}
  >
    {type === "success" ? <CheckCircle size={18} /> : <AlertCircle size={18} />}
    {msg}
  </div>
);
