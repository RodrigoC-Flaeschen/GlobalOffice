/**
 * Schema de validação do formulário de contato usando Zod.
 * Compartilhado entre o Route Handler (/api/contato/route.ts) e
 * opcionalmente pelo formulário client para manter regras sincronizadas.
 * O campo `website` é um honeypot anti-spam — deve estar sempre vazio.
 */

import { z } from "zod";

export const contactSchema = z.object({
  nome: z
    .string()
    .min(2, "Por favor, informe seu nome completo.")
    .max(100, "Nome muito longo."),
  email: z
    .string()
    .email("Informe um e-mail válido.")
    .max(254, "E-mail muito longo."),
  telefone: z
    .string()
    .min(8, "Informe um telefone ou WhatsApp válido.")
    .max(20, "Telefone muito longo."),
  empresa: z
    .string()
    .min(2, "Informe o nome do escritório ou empresa.")
    .max(150, "Nome do escritório ou empresa muito longo."),
  mensagem: z
    .string()
    .min(5, "Escreva uma mensagem com pelo menos 5 caracteres.")
    .max(2000, "Mensagem muito longa. Limite de 2.000 caracteres."),
  /** Campo honeypot — bots tendem a preencher todos os campos visíveis. */
  website: z.string().max(0).optional(),
});

export type ContactFormData = z.infer<typeof contactSchema>;
