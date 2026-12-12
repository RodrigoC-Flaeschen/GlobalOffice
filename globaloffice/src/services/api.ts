/*
 * Axios API client for GlobalOffice
 * Handles base URL configuration, JWT injection, and automatic token refresh on 401
 *
 * Sessão protegida: o token de renovação fica num cookie HttpOnly que nenhum script lê
 * (o navegador envia sozinho para /api/v1/auth). O token de acesso, de vida curta, fica
 * só na memória desta aba: não vai para o localStorage.
 */

import axios, { AxiosError } from "axios";

const baseURL = import.meta.env.VITE_API_URL ?? "http://localhost:3000/api";

export const api = axios.create({
  baseURL,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

// Token de acesso só em memória
let accessToken: string | null = null;

// Limpa o que versões antigas deixaram guardado no navegador.
try {
  localStorage.removeItem("access_token");
  localStorage.removeItem("refresh_token");
} catch {
  /* navegador sem localStorage */
}

export const getAccessToken = () => accessToken;
export const setAccessToken = (token: string | null) => {
  accessToken = token;
};
export const clearTokens = () => {
  accessToken = null;
};

/** Pede um token de acesso novo usando o cookie da sessão. */
export async function renovarSessao(): Promise<string> {
  const res = await axios.post(`${baseURL}/v1/auth/refresh`, {}, { withCredentials: true });
  const token = res.data?.data?.accessToken ?? res.data?.accessToken;
  if (!token) throw new Error("Sessão encerrada");
  accessToken = token;
  return token;
}

// Request interceptor — inject Bearer token
api.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Track if a refresh is in progress to avoid loops
let isRefreshing = false;
let failedQueue: Array<{ resolve: (v: string) => void; reject: (e: unknown) => void }> = [];

const processQueue = (error: unknown, token: string | null) => {
  failedQueue.forEach((p) => (error ? p.reject(error) : p.resolve(token!)));
  failedQueue = [];
};

// Response interceptor — handle 401 with refresh
api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as any;

    const url = String(originalRequest?.url ?? "");
    const rotaDeLogin = /\/v1\/auth\/(login|refresh|verify-2fa|logout)/.test(url);
    if (error.response?.status === 401 && !originalRequest._retry && !rotaDeLogin) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then((token) => {
          originalRequest.headers.Authorization = `Bearer ${token}`;
          return api(originalRequest);
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const novo = await renovarSessao();
        processQueue(null, novo);
        originalRequest.headers.Authorization = `Bearer ${novo}`;
        return api(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        clearTokens();
        return Promise.reject(refreshError); // AuthContext limpa user → PrivateRoute redireciona
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

export function getErrorMessage(error: unknown): string {
  if (error instanceof AxiosError) {
    if (!error.response) {
      return "Não foi possível conectar ao servidor. Verifique sua conexão com a internet.";
    }
    const data = error.response?.data as { message?: string | string[]; errors?: string[] } | undefined;
    // Prefer detailed validation errors when available
    if (data?.errors && Array.isArray(data.errors) && data.errors.length > 0) {
      return data.errors.join(", ");
    }
    if (data?.message) {
      return Array.isArray(data.message) ? data.message.join(", ") : data.message;
    }
    if (error.response.status === 401) return "Usuário ou senha incorretos.";
    if (error.response.status === 403) return "Acesso negado.";
    if (error.response.status >= 500) return "Erro interno do servidor. Tente novamente em instantes.";
    return error.message;
  }
  if (error instanceof Error) return error.message;
  return "Erro inesperado";
}
