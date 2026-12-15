/*
 * ResetPasswordPage — allows users to set a new password using a reset token
 * Accessed via /reset-password?token=TOKEN (link sent by email)
 * On success, redirects to /login with a success message
 */

import React, { useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { authService } from "../../services/auth.service";
import { getErrorMessage } from "../../services/api";
import { Eye, EyeOff } from "lucide-react";
import { cor } from "../../styles/cores";

export const ResetPasswordPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") ?? "";

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (newPassword.length === 0) {
      setError("Informe a nova senha.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("As senhas não coincidem.");
      return;
    }
    if (!token) {
      setError("Token inválido. Solicite um novo link de recuperação.");
      return;
    }

    setIsLoading(true);
    try {
      await authService.resetPassword(token, newPassword);
      navigate("/login", {
        state: { successMessage: "Senha atualizada com sucesso! Faça login com sua nova senha." },
        replace: true,
      });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center px-4"
      style={{
        background: `linear-gradient(135deg, ${cor.brand950} 0%, ${cor.brand900} 50%, ${cor.brand900} 100%)`,
      }}
    >
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="flex justify-center mb-8">
          <img
            src="/images/logo-globaloffice.jpeg"
            alt="Global Office"
            className="h-20 object-contain rounded-lg shadow-lg"
          />
        </div>

        {/* Card */}
        <div className="bg-white rounded-2xl shadow-2xl p-8">
          <h2 className="text-xl font-bold text-gray-800 text-center mb-1">Redefinir Senha</h2>
          <p className="text-gray-500 text-center text-sm mb-6">
            Crie uma nova senha para sua conta.
          </p>

          {!token && (
            <div className="bg-red-50 border border-red-200 text-red-600 text-sm rounded-xl p-3 mb-5">
              Link inválido ou expirado. Solicite um novo link de recuperação de senha.
            </div>
          )}

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-600 text-sm rounded-xl p-3 mb-5">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* New password */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Nova Senha</label>
              <div className="relative">
                <input
                  type={showNew ? "text" : "password"}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Nova senha"
                  required
                  disabled={isLoading || !token}
                  className="w-full px-4 py-3 pr-12 rounded-xl border text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 transition"
                  style={{ borderColor: cor.gray300, "--tw-ring-color": cor.brand600 } as React.CSSProperties}
                />
                <button
                  type="button"
                  onClick={() => setShowNew(!showNew)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  {showNew ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {/* Confirm password */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Confirmar Senha
              </label>
              <div className="relative">
                <input
                  type={showConfirm ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repita a nova senha"
                  required
                  disabled={isLoading || !token}
                  className="w-full px-4 py-3 pr-12 rounded-xl border text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 transition"
                  style={{ borderColor: cor.gray300, "--tw-ring-color": cor.brand600 } as React.CSSProperties}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm(!showConfirm)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  {showConfirm ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading || !token}
              className="w-full py-3 rounded-xl font-semibold text-white transition"
              style={{
                background: isLoading || !token ? cor.brand200 : cor.brand600,
                cursor: isLoading || !token ? "not-allowed" : "pointer",
              }}
            >
              {isLoading ? "Atualizando..." : "Atualizar Senha"}
            </button>
          </form>

          <div className="text-center mt-5">
            <button
              type="button"
              onClick={() => navigate("/login")}
              className="text-sm font-medium hover:underline transition"
              style={{ color: cor.brand500 }}
            >
              Voltar ao login
            </button>
          </div>
        </div>

        <p className="text-center text-xs mt-6" style={{ color: cor.gray500 }}>
          &copy; {new Date().getFullYear()} Global Office. Todos os direitos reservados.
        </p>
      </div>
    </div>
  );
};

export default ResetPasswordPage;
