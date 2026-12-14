/*
 * ProtectedRoute component for GlobalOffice
 * Redirects unauthenticated users to /login and blocks non-master users from master-only pages
 */

import React from "react";
import { Navigate, useLocation } from "react-router";
import { useAuth } from "../../hooks/useAuth";

interface Props {
  children: React.ReactNode;
  requireMaster?: boolean;
}

export const ProtectedRoute: React.FC<Props> = ({ children, requireMaster }) => {
  const { user, isLoading, isAuthenticated } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-brand-500"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Primeiro acesso com a senha inicial: só entra no sistema depois de trocar.
  if (user?.trocarSenha) {
    return <Navigate to="/trocar-senha" replace />;
  }

  if (requireMaster && !user?.isMasterTenant) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-800 dark:text-white">Acesso Negado</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-2">
            Você não tem permissão para acessar esta página.
          </p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};
