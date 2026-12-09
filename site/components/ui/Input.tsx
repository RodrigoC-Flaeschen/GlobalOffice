/**
 * Componente Input reutilizável com suporte a forwardRef.
 * Aplica o design system da Qualidata (azul marinho + branco).
 * Aceita todas as props nativas de <input> e <textarea> via overload.
 */

import { forwardRef } from "react";
import type { ComponentPropsWithoutRef } from "react";
import { cn } from "@/lib/cn";

const inputBase =
  "w-full rounded-md border bg-white/5 px-4 py-2.5 text-sm text-white placeholder:text-slate-500 transition-colors focus:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-400/30 disabled:pointer-events-none disabled:opacity-60";

const inputVariants = {
  default: "border-white/15 hover:border-white/25",
  error: "border-red-500/70 focus:border-red-400 focus:ring-red-400/30",
} as const;

type InputProps = ComponentPropsWithoutRef<"input"> & {
  hasError?: boolean;
};

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, hasError = false, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        inputBase,
        hasError ? inputVariants.error : inputVariants.default,
        className
      )}
      aria-invalid={hasError || undefined}
      {...props}
    />
  )
);
Input.displayName = "Input";

type TextareaProps = ComponentPropsWithoutRef<"textarea"> & {
  hasError?: boolean;
};

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, hasError = false, ...props }, ref) => (
    <textarea
      ref={ref}
      className={cn(
        inputBase,
        "min-h-[120px] resize-y",
        hasError ? inputVariants.error : inputVariants.default,
        className
      )}
      aria-invalid={hasError || undefined}
      {...props}
    />
  )
);
Textarea.displayName = "Textarea";
