/**
 * FormField — encapsula label + controle + slot de erro acessível.
 * Usa aria-describedby para associar a mensagem de erro ao campo.
 * Reutilizável para todos os campos do ContactForm.
 */

import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type FormFieldProps = {
  id: string;
  label: string;
  error?: string;
  required?: boolean;
  className?: string;
  children: ReactNode;
};

export function FormField({
  id,
  label,
  error,
  required = false,
  className,
  children,
}: FormFieldProps) {
  const errorId = `${id}-error`;

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label
        htmlFor={id}
        className="text-sm font-medium text-slate-200"
      >
        {label}
        {required && (
          <span aria-hidden="true" className="ml-1 text-brand-400">
            *
          </span>
        )}
      </label>

      {/* O children deve receber id={id} e aria-describedby={errorId} */}
      {children}

      {error && (
        <p
          id={errorId}
          role="alert"
          className="text-xs text-red-400"
        >
          {error}
        </p>
      )}
    </div>
  );
}
