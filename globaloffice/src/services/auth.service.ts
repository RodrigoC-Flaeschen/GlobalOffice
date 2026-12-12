/*
 * Authentication service for GlobalOffice
 * Handles login, logout, current user retrieval, and password recovery flows
 */

import { api, clearTokens } from "./api";
import { LoginResponse, Requires2FAResponse } from "../types/auth.types";

export const authService = {
  async login(
    cnpj: string,
    login: string,
    password: string,
    recaptchaToken?: string
  ): Promise<LoginResponse | Requires2FAResponse> {
    const res = await api.post("/v1/auth/login", {
      cnpj: cnpj || undefined,
      login,
      password,
      recaptchaToken,
    });
    return res.data.data;
  },

  async verify2FA(twoFAToken: string, code: string): Promise<LoginResponse> {
    const res = await api.post("/v1/auth/verify-2fa", { twoFAToken, code });
    return res.data.data;
  },

  /** Sai: a API apaga a sessão e o cookie. */
  async logout(): Promise<void> {
    try {
      await api.post("/v1/auth/logout", {});
    } catch (_) {
      /* ignore errors on logout */
    }
    clearTokens();
  },

  async getMe() {
    const res = await api.get("/v1/auth/me");
    return res.data.data;
  },

  async trocarSenha(senhaAtual: string, novaSenha: string): Promise<LoginResponse> {
    const res = await api.post("/v1/auth/trocar-senha", { senhaAtual, novaSenha });
    return res.data.data;
  },

  async forgotPassword(cnpj: string, login: string): Promise<void> {
    await api.post("/v1/auth/forgot-password", { cnpj, login });
  },

  async resetPassword(token: string, newPassword: string): Promise<void> {
    await api.post("/v1/auth/reset-password", { token, newPassword });
  },
};
