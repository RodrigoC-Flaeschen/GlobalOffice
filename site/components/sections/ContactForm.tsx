/**
 * Formulário de contato da Qualidata Informática.
 * Client component — usa estado para validação, submissão e feedback.
 * Envia para POST /api/contato com validação server-side.
 * Inclui campo honeypot anti-spam oculto.
 */

"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input, Textarea } from "@/components/ui/Input";
import { FormField } from "@/components/ui/FormField";

type FieldErrors = {
  nome?: string;
  email?: string;
  telefone?: string;
  empresa?: string;
  mensagem?: string;
  general?: string;
};

type FormStatus = "idle" | "submitting" | "success" | "error";

const initialValues = {
  nome: "",
  email: "",
  telefone: "",
  empresa: "",
  mensagem: "",
  website: "", // honeypot
};

function validateClientSide(values: typeof initialValues): FieldErrors {
  const errors: FieldErrors = {};

  if (!values.nome.trim() || values.nome.trim().length < 2) {
    errors.nome = "Por favor, informe seu nome completo.";
  }

  if (!values.email.trim()) {
    errors.email = "Informe seu e-mail.";
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) {
    errors.email = "Informe um e-mail válido.";
  }

  if (!values.telefone.trim() || values.telefone.trim().length < 8) {
    errors.telefone = "Informe um telefone ou WhatsApp válido.";
  }

  if (!values.empresa.trim() || values.empresa.trim().length < 2) {
    errors.empresa = "Informe o nome do escritório ou empresa.";
  }

  if (!values.mensagem.trim() || values.mensagem.trim().length < 5) {
    errors.mensagem = "Escreva uma mensagem com pelo menos 5 caracteres.";
  }

  return errors;
}

export function ContactForm() {
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [status, setStatus] = useState<FormStatus>("idle");

  function handleChange(
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) {
    const { name, value } = e.target;
    setValues((prev) => ({ ...prev, [name]: value }));
    // Limpa o erro do campo ao editar
    if (errors[name as keyof FieldErrors]) {
      setErrors((prev) => ({ ...prev, [name]: undefined }));
    }
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    // Validação client-side
    const clientErrors = validateClientSide(values);
    if (Object.keys(clientErrors).length > 0) {
      setErrors(clientErrors);
      return;
    }

    setStatus("submitting");
    setErrors({});

    try {
      const response = await fetch("/api/contato", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });

      const data = await response.json();

      if (!response.ok || !data.ok) {
        if (data.errors) {
          setErrors(data.errors);
          setStatus("idle");
        } else {
          setStatus("error");
        }
        return;
      }

      setStatus("success");
      setValues(initialValues);
    } catch {
      setStatus("error");
    }
  }

  if (status === "success") {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex flex-col items-center rounded-2xl border border-green-500/30 bg-green-500/10 px-8 py-12 text-center"
      >
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-green-500/20 text-green-400">
          <svg className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
          </svg>
        </div>
        <h3 className="text-lg font-semibold text-white">Mensagem enviada com sucesso!</h3>
        <p className="mt-2 max-w-sm text-sm text-slate-300">
          Recebemos seu contato e retornaremos em breve. Se preferir, pode nos chamar
          diretamente pelo WhatsApp.
        </p>
        <button
          type="button"
          onClick={() => setStatus("idle")}
          className="mt-6 text-sm text-brand-400 underline underline-offset-2 hover:text-brand-300"
        >
          Enviar outra mensagem
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      aria-label="Formulário de contato"
      noValidate
    >
      {status === "error" && (
        <div
          role="alert"
          className="mb-5 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300"
        >
          Ocorreu um erro ao enviar. Por favor, tente novamente ou entre em contato pelo WhatsApp.
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="nome" label="Nome completo" error={errors.nome} required className="sm:col-span-2">
          <Input
            id="nome"
            name="nome"
            type="text"
            autoComplete="name"
            placeholder="Seu nome completo"
            value={values.nome}
            onChange={handleChange}
            hasError={!!errors.nome}
            aria-describedby={errors.nome ? "nome-error" : undefined}
            disabled={status === "submitting"}
          />
        </FormField>

        <FormField id="email" label="E-mail" error={errors.email} required>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="seu@email.com.br"
            value={values.email}
            onChange={handleChange}
            hasError={!!errors.email}
            aria-describedby={errors.email ? "email-error" : undefined}
            disabled={status === "submitting"}
          />
        </FormField>

        <FormField id="telefone" label="Telefone / WhatsApp" error={errors.telefone} required>
          <Input
            id="telefone"
            name="telefone"
            type="tel"
            autoComplete="tel"
            placeholder="(61) 9 0000-0000"
            value={values.telefone}
            onChange={handleChange}
            hasError={!!errors.telefone}
            aria-describedby={errors.telefone ? "telefone-error" : undefined}
            disabled={status === "submitting"}
          />
        </FormField>

        <FormField id="empresa" label="Escritório / Empresa" error={errors.empresa} required className="sm:col-span-2">
          <Input
            id="empresa"
            name="empresa"
            type="text"
            autoComplete="organization"
            placeholder="Nome do escritório ou empresa"
            value={values.empresa}
            onChange={handleChange}
            hasError={!!errors.empresa}
            aria-describedby={errors.empresa ? "empresa-error" : undefined}
            disabled={status === "submitting"}
          />
        </FormField>

        <FormField id="mensagem" label="Mensagem" error={errors.mensagem} required className="sm:col-span-2">
          <Textarea
            id="mensagem"
            name="mensagem"
            placeholder="Descreva como podemos ajudar seu escritório..."
            value={values.mensagem}
            onChange={handleChange}
            hasError={!!errors.mensagem}
            aria-describedby={errors.mensagem ? "mensagem-error" : undefined}
            disabled={status === "submitting"}
          />
        </FormField>
      </div>

      {/* Campo honeypot anti-spam — oculto de usuários reais */}
      <div aria-hidden="true" className="hidden">
        <label htmlFor="website">Não preencha este campo</label>
        <input
          id="website"
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={values.website}
          onChange={handleChange}
        />
      </div>

      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-slate-500">
          Campos marcados com <span className="text-brand-400">*</span> são obrigatórios.
        </p>
        <Button
          type="submit"
          disabled={status === "submitting"}
          className="w-full sm:w-auto"
        >
          {status === "submitting" ? (
            <>
              <svg
                aria-hidden="true"
                className="h-4 w-4 animate-spin"
                fill="none"
                viewBox="0 0 24 24"
              >
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              Enviando...
            </>
          ) : (
            "Enviar mensagem"
          )}
        </Button>
      </div>
    </form>
  );
}
