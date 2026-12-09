/*
 * Authentication context for GlobalOffice
 * Provides user state, login/logout actions, and session restoration on page load
 */

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";
import { User } from "../types/auth.types";
import { authService } from "../services/auth.service";
import { setTokens, clearTokens, getAccessToken, getRefreshToken } from "../services/api";

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (cnpj: string, login: string, password: string, recaptchaToken?: string) => Promise<void>;
  loginWith2FA: (twoFAToken: string, code: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function horaParaMinutos(hora: string): number {
  const [h, m] = hora.split(':').map(Number);
  return h * 60 + m;
}

function agora(): number {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [sessionWarning, setSessionWarning] = useState<string | null>(null);
  const sessionTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const initAuth = useCallback(async () => {
    const token = getAccessToken();
    if (!token) {
      setIsLoading(false);
      return;
    }
    try {
      const meData = await authService.getMe();
      setUser({
        id: meData.id,
        name: meData.name,
        email: meData.email,
        userType: meData.userType,
        isMasterTenant: meData.isMasterTenant ?? false,
        tenantId: meData.tenantId,
        isController: meData.isController ?? false,
        editarAtendimentoFinanceiro: meData.editarAtendimentoFinanceiro ?? false,
        editarAtendimento: meData.editarAtendimento ?? false,
        modules: meData.modules ?? [],
        photoUrl: meData.photoUrl ?? null,
        atalhos: meData.atalhos ?? [],
      });
    } catch {
      clearTokens();
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    initAuth();
  }, [initAuth]);

  const stopSessionTimer = useCallback(() => {
    if (sessionTimerRef.current) {
      clearInterval(sessionTimerRef.current);
      sessionTimerRef.current = null;
    }
  }, []);

  const startSessionTimer = useCallback((horarioAcesso: User['horarioAcesso'], logoutFn: () => void) => {
    stopSessionTimer();
    if (!horarioAcesso?.intervalos?.length) return;
    const intervalosValidos = horarioAcesso.intervalos.filter((i) => i.inicio && i.fim);
    if (!intervalosValidos.length) return;

    sessionTimerRef.current = setInterval(() => {
      const now = agora();
      const dentroDeAlgum = intervalosValidos.some(
        (i) => now >= horaParaMinutos(i.inicio) && now <= horaParaMinutos(i.fim),
      );
      if (!dentroDeAlgum) {
        setSessionWarning(null);
        logoutFn();
        return;
      }
      // Warn 5 min before end of the current interval
      const emAndamento = intervalosValidos.find(
        (i) => now >= horaParaMinutos(i.inicio) && now <= horaParaMinutos(i.fim),
      );
      if (emAndamento) {
        const fimMin = horaParaMinutos(emAndamento.fim);
        if (fimMin - now <= 5) {
          setSessionWarning(`Seu acesso ao sistema se encerrará às ${emAndamento.fim}. Salve seu trabalho.`);
        } else {
          setSessionWarning(null);
        }
      }
    }, 30_000);
  }, [stopSessionTimer]);

  const login = async (cnpj: string, loginStr: string, password: string, recaptchaToken?: string) => {
    const result = await authService.login(cnpj, loginStr, password, recaptchaToken);

    // If 2FA is required, propagate to LoginPage via thrown marker
    if ('requires2FA' in result && result.requires2FA) {
      throw { requires2FA: true, twoFAToken: result.twoFAToken };
    }

    const res = result as import("../types/auth.types").LoginResponse;
    setTokens(res.accessToken, res.refreshToken);
    const newUser: User = {
      id: res.user.id,
      name: res.user.name,
      userType: res.user.userType,
      isMasterTenant: res.user.isMasterTenant ?? false,
      tenantId: res.user.tenantId,
      isController: res.user.isController ?? false,
      editarAtendimentoFinanceiro: res.user.editarAtendimentoFinanceiro ?? false,
      editarAtendimento: res.user.editarAtendimento ?? false,
      modules: res.user.modules ?? [],
      horarioAcesso: (res.user as any).horarioAcesso ?? null,
      atalhos: (res.user as any).atalhos ?? [],
    };
    setUser(newUser);
    startSessionTimer(newUser.horarioAcesso, doLogout);
  };

  const loginWith2FA = async (twoFAToken: string, code: string) => {
    const res = await authService.verify2FA(twoFAToken, code);
    setTokens(res.accessToken, res.refreshToken);
    const newUser: User = {
      id: res.user.id,
      name: res.user.name,
      userType: res.user.userType,
      isMasterTenant: res.user.isMasterTenant ?? false,
      tenantId: res.user.tenantId,
      isController: res.user.isController ?? false,
      editarAtendimentoFinanceiro: res.user.editarAtendimentoFinanceiro ?? false,
      editarAtendimento: res.user.editarAtendimento ?? false,
      modules: res.user.modules ?? [],
      horarioAcesso: (res.user as any).horarioAcesso ?? null,
      atalhos: (res.user as any).atalhos ?? [],
    };
    setUser(newUser);
    startSessionTimer(newUser.horarioAcesso, doLogout);
  };

  const refreshUser = useCallback(async () => {
    try {
      const meData = await authService.getMe();
      setUser((prev) => prev ? {
        ...prev,
        name: meData.name,
        email: meData.email,
        photoUrl: meData.photoUrl ?? null,
        userType: meData.userType,
        isMasterTenant: meData.isMasterTenant ?? false,
        atalhos: meData.atalhos ?? [],
      } : null);
    } catch {
      // silently ignore refresh errors
    }
  }, []);

  async function doLogout() {
    stopSessionTimer();
    setSessionWarning(null);
    const rt = getRefreshToken();
    if (rt) await authService.logout(rt).catch(() => {});
    clearTokens();
    setUser(null);
  }

  const logout = () => doLogout();

  return (
    <AuthContext.Provider value={{ user, isLoading, isAuthenticated: !!user, login, loginWith2FA, logout, refreshUser }}>
      {children}
      {sessionWarning && (
        <div
          style={{ position: 'fixed', bottom: 24, left: '50%', transform: 'translateX(-50%)', zIndex: 999999 }}
          className="bg-yellow-500 text-white px-6 py-3 rounded-lg shadow-lg flex items-center gap-4 max-w-lg"
        >
          <span className="text-sm font-medium">{sessionWarning}</span>
          <button
            onClick={() => setSessionWarning(null)}
            className="ml-auto text-white/80 hover:text-white text-lg leading-none"
          >
            ×
          </button>
        </div>
      )}
    </AuthContext.Provider>
  );
};

export const useAuthContext = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuthContext must be used within AuthProvider");
  return ctx;
};
