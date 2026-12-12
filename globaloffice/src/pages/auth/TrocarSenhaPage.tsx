/*
 * TrocarSenhaPage — troca de senha obrigatória no primeiro acesso.
 * Quem entra com a senha inicial (123456) é trazido para cá e só usa o sistema depois
 * de criar uma senha própria. Também serve para trocar a senha por vontade própria.
 */

import React, { useId, useState } from "react";
import { Navigate, useNavigate } from "react-router";
import { Eye, EyeOff } from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import { getErrorMessage } from "../../services/api";

const REGRA = "Pelo menos 8 caracteres, com letras e números.";

function problemaNaSenha(senha: string): string | null {
  if (senha.length < 8 || !/[A-Za-z]/.test(senha) || !/\d/.test(senha)) {
    return "A senha precisa ter pelo menos 8 caracteres, com letras e números.";
  }
  if (senha === "123456") return "Escolha uma senha diferente da senha inicial.";
  return null;
}

interface CampoSenhaProps {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete: string;
  disabled: boolean;
  describedBy?: string;
  autoFocus?: boolean;
}

const CampoSenha: React.FC<CampoSenhaProps> = ({
  id, label, value, onChange, autoComplete, disabled, describedBy, autoFocus,
}) => {
  const [visivel, setVisivel] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-gray-700 mb-1">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={visivel ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          aria-describedby={describedBy}
          required
          disabled={disabled}
          autoFocus={autoFocus}
          className="w-full px-4 py-3 pr-12 rounded-xl border border-gray-300 text-gray-800 placeholder-gray-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 transition"
        />
        <button
          type="button"
          onClick={() => setVisivel(!visivel)}
          aria-label={visivel ? `Esconder ${label.toLowerCase()}` : `Mostrar ${label.toLowerCase()}`}
          aria-pressed={visivel}
          className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded text-gray-500 hover:text-gray-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        >
          {visivel ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
        </button>
      </div>
    </div>
  );
};

export const TrocarSenhaPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, isLoading: carregandoSessao, isAuthenticated, trocarSenha, logout } = useAuth();
  const ids = useId();

  const [senhaAtual, setSenhaAtual] = useState("");
  const [novaSenha, setNovaSenha] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);

  if (carregandoSessao) return null;
  if (!isAuthenticated) return <Navigate to="/login" replace />;

  const obrigatoria = !!user?.trocarSenha;

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro("");
    const problema = problemaNaSenha(novaSenha);
    if (problema) return setErro(problema);
    if (novaSenha !== confirmacao) return setErro("A confirmação não é igual à nova senha.");
    if (novaSenha === senhaAtual) return setErro("A nova senha precisa ser diferente da atual.");

    setSalvando(true);
    try {
      await trocarSenha(senhaAtual, novaSenha);
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setErro(getErrorMessage(err));
    } finally {
      setSalvando(false);
    }
  };

  return (
    <main
      className="min-h-screen flex items-center justify-center px-4"
      style={{ background: "linear-gradient(135deg, #0a1628 0%, #0d1f3d 50%, #112244 100%)" }}
    >
      <div className="w-full max-w-md">
        <div className="flex justify-center mb-8">
          <img
            src="/images/logo-globaloffice.jpeg"
            alt="Global Office"
            className="h-20 object-contain rounded-lg shadow-lg"
          />
        </div>

        <div className="bg-white rounded-2xl shadow-2xl p-8">
          <h1 className="text-xl font-bold text-gray-800 text-center mb-1">
            {obrigatoria ? "Crie sua senha" : "Trocar senha"}
          </h1>
          <p className="text-gray-600 text-center text-sm mb-6">
            {obrigatoria
              ? `Olá, ${user?.name ?? ""}. Este é seu primeiro acesso: troque a senha inicial por uma senha só sua para continuar.`
              : "Informe a senha atual e escolha a nova senha."}
          </p>

          {erro && (
            <div role="alert" className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl p-3 mb-5">
              {erro}
            </div>
          )}

          <form onSubmit={enviar} className="space-y-4" noValidate>
            <CampoSenha
              id={`${ids}-atual`}
              label="Senha atual"
              value={senhaAtual}
              onChange={setSenhaAtual}
              autoComplete="current-password"
              disabled={salvando}
              autoFocus
            />
            <CampoSenha
              id={`${ids}-nova`}
              label="Nova senha"
              value={novaSenha}
              onChange={setNovaSenha}
              autoComplete="new-password"
              disabled={salvando}
              describedBy={`${ids}-regra`}
            />
            <p id={`${ids}-regra`} className="-mt-2 text-xs text-gray-600">{REGRA}</p>
            <CampoSenha
              id={`${ids}-confirma`}
              label="Confirme a nova senha"
              value={confirmacao}
              onChange={setConfirmacao}
              autoComplete="new-password"
              disabled={salvando}
            />

            <button
              type="submit"
              disabled={salvando}
              className="w-full py-3 rounded-xl font-semibold text-white bg-brand-600 hover:bg-brand-700 disabled:opacity-60 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-brand-500 transition"
            >
              {salvando ? "Salvando..." : "Salvar nova senha"}
            </button>
          </form>

          <div className="text-center mt-5">
            {obrigatoria ? (
              <button
                type="button"
                onClick={() => logout()}
                className="text-sm font-medium text-brand-600 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 rounded"
              >
                Sair
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate(-1)}
                className="text-sm font-medium text-brand-600 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 rounded"
              >
                Voltar
              </button>
            )}
          </div>
        </div>
      </div>
    </main>
  );
};

export default TrocarSenhaPage;
