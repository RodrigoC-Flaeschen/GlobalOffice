import React, { useState, useRef, useEffect } from "react";
import { useNavigate, useLocation } from "react-router";
import ReCAPTCHA from "react-google-recaptcha";
import { useAuth } from "../../hooks/useAuth";
import { authService } from "../../services/auth.service";
import { getErrorMessage } from "../../services/api";
import { Lock, User, Eye, EyeOff, Building2, X, ShieldCheck } from "lucide-react";
import { cor } from "../../styles/cores";

/* ─── Iframe Modal ─── */
const IframeModal: React.FC<{ url: string; title: string; onClose: () => void }> = ({ url, title, onClose }) => (
  <div
    className="fixed inset-0 z-50 flex items-center justify-center p-4"
    style={{ background: "rgba(0,0,0,0.75)" }}
    onClick={(e) => e.target === e.currentTarget && onClose()}
  >
    <div className="flex flex-col w-full max-w-4xl rounded-xl overflow-hidden shadow-2xl"
      style={{ height: "85vh", background: cor.brand900 }}>
      <div className="flex items-center justify-between px-4 py-2.5"
        style={{ background: "rgba(8,25,65,0.95)", borderBottom: "1px solid rgba(100,160,255,0.2)" }}>
        <span className="text-xs font-semibold tracking-widest" style={{ color: cor.brand300 }}>
          {title}
        </span>
        <button aria-label="Fechar" onClick={onClose} className="text-blue-300 hover:text-white transition">
          <X size={18} />
        </button>
      </div>
      <iframe src={url} title={title} className="flex-1 w-full border-0 bg-white" />
    </div>
  </div>
);

// Chave pública (do site). Sem configuração, usa a chave de TESTE do Google
// (sempre aprova e mostra o aviso "somente para testes").
const RECAPTCHA_SITE_KEY =
  import.meta.env.VITE_RECAPTCHA_SITE_KEY || "6LeIxAcTAAAAAJcZVRqyHh71UMIEGNQ_MXjiZKhI";
// Em homologação/testes automatizados o reCAPTCHA pode ser desligado no build
// (VITE_RECAPTCHA_DISABLED=true). Nunca usar em produção.
const RECAPTCHA_DISABLED = import.meta.env.VITE_RECAPTCHA_DISABLED === "true";

function formatCpfCnpj(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 14);
  if (digits.length <= 11) {
    return digits
      .replace(/^(\d{3})/, "$1.")
      .replace(/^(\d{3})\.(\d{3})/, "$1.$2.")
      .replace(/^(\d{3})\.(\d{3})\.(\d{3})/, "$1.$2.$3-");
  }
  return digits
    .replace(/^(\d{2})/, "$1.")
    .replace(/^(\d{2})\.(\d{3})/, "$1.$2.")
    .replace(/^(\d{2})\.(\d{3})\.(\d{3})/, "$1.$2.$3/")
    .replace(/^(\d{2})\.(\d{3})\.(\d{3})\/(\d{4})/, "$1.$2.$3/$4-");
}

/* ─── Forgot-Password Modal ─── */
const ForgotPasswordModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [cnpj, setCnpj] = useState("");
  const [login, setLogin] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      await authService.forgotPassword(cnpj.replace(/\D/g, ""), login);
    } catch {
      /* never reveal errors */
    } finally {
      setIsLoading(false);
      setSubmitted(true);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.7)" }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        className="w-full max-w-sm rounded-2xl p-7"
        style={{
          background: "rgba(10, 30, 70, 0.95)",
          border: "1px solid rgba(100, 160, 255, 0.25)",
          backdropFilter: "blur(16px)",
        }}
      >
        <h3 className="text-base font-semibold text-white mb-1 tracking-wide">RECUPERAR SENHA</h3>

        {submitted ? (
          <>
            <p className="text-blue-300 text-sm mt-3 mb-5">
              Se o usuário estiver cadastrado, você receberá um e-mail com instruções para
              redefinir sua senha. Verifique também sua caixa de spam.
            </p>
            <button
              onClick={onClose}
              className="w-full py-2.5 rounded-lg font-bold text-sm text-white uppercase tracking-wider"
              style={{ background: cor.brand600 }}
            >
              Fechar
            </button>
          </>
        ) : (
          <>
            <p className="text-blue-300 text-xs mb-5 mt-2">
              Informe seu CNPJ e usuário para receber as instruções por e-mail.
            </p>
            <form onSubmit={handleSubmit} className="space-y-2.5">
              <div className="relative">
                <Building2 size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-blue-400" />
                <input
                  type="text"
                  value={cnpj}
                  onChange={(e) => {
                    const rawNew = e.target.value.replace(/\D/g, "");
                    const rawOld = cnpj.replace(/\D/g, "");
                    if (rawNew.length === rawOld.length && e.target.value.length < cnpj.length) {
                      setCnpj(formatCpfCnpj(rawNew.slice(0, -1)));
                    } else {
                      setCnpj(formatCpfCnpj(e.target.value));
                    }
                  }}
                  placeholder="CNPJ"
                  required
                  className="w-full pl-9 pr-4 py-2.5 rounded-lg text-sm text-white placeholder-blue-300 focus:outline-none"
                  style={{ background: "rgba(255,255,255,0.08)", border: "1px solid rgba(100,160,255,0.2)" }}
                />
              </div>
              <div className="relative">
                <User size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-blue-400" />
                <input
                  type="text"
                  value={login}
                  onChange={(e) => setLogin(e.target.value)}
                  placeholder="Usuário"
                  required
                  className="w-full pl-9 pr-4 py-2.5 rounded-lg text-sm text-white placeholder-blue-300 focus:outline-none"
                  style={{ background: "rgba(255,255,255,0.08)", border: "1px solid rgba(100,160,255,0.2)" }}
                />
              </div>
              <div className="flex gap-3 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 py-2.5 rounded-lg text-sm font-bold uppercase tracking-wider text-blue-300"
                  style={{ border: "1px solid rgba(100,160,255,0.3)" }}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isLoading}
                  className="flex-1 py-2.5 rounded-lg text-sm font-bold uppercase tracking-wider text-white"
                  style={{ background: isLoading ? cor.brand700 : cor.brand600 }}
                >
                  {isLoading ? "Enviando..." : "Enviar"}
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
};

/* ─── OTP Step (2FA verification) ─── */
interface OtpStepProps {
  twoFAToken: string;
  onBack: () => void;
  onSuccess: () => void;
}

const OTP_LENGTH = 6;
const TIMER_SECONDS = 10 * 60;

const OtpStep: React.FC<OtpStepProps> = ({ twoFAToken, onBack, onSuccess }) => {
  const { loginWith2FA } = useAuth();
  const [digits, setDigits] = useState<string[]>(Array(OTP_LENGTH).fill(""));
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(TIMER_SECONDS);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    inputRefs.current[0]?.focus();
  }, []);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const id = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [secondsLeft]);

  const formatTimer = (s: number) => {
    const m = Math.floor(s / 60).toString().padStart(2, "0");
    const sec = (s % 60).toString().padStart(2, "0");
    return `${m}:${sec}`;
  };

  const handleDigitChange = (index: number, value: string) => {
    const digit = value.replace(/\D/g, "").slice(-1);
    const next = [...digits];
    next[index] = digit;
    setDigits(next);
    if (digit && index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !digits[index] && index > 0) {
      const next = [...digits];
      next[index - 1] = "";
      setDigits(next);
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, OTP_LENGTH);
    const next = Array(OTP_LENGTH).fill("");
    for (let i = 0; i < pasted.length; i++) next[i] = pasted[i];
    setDigits(next);
    const focusIdx = Math.min(pasted.length, OTP_LENGTH - 1);
    inputRefs.current[focusIdx]?.focus();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = digits.join("");
    if (code.length < OTP_LENGTH) {
      setError("Digite os 6 dígitos do código.");
      return;
    }
    setError("");
    setIsLoading(true);
    try {
      await loginWith2FA(twoFAToken, code);
      onSuccess();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  };

  const glassBg: React.CSSProperties = {
    background: "rgba(8, 25, 65, 0.72)",
    border: "1px solid rgba(100, 160, 255, 0.18)",
    backdropFilter: "blur(18px)",
    WebkitBackdropFilter: "blur(18px)",
    boxShadow: "0 8px 40px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.05)",
  };

  const digitInputStyle: React.CSSProperties = {
    background: "rgba(255,255,255,0.07)",
    border: "1px solid rgba(100,160,255,0.3)",
    color: "white",
    width: "44px",
    height: "52px",
    borderRadius: "10px",
    fontSize: "22px",
    fontWeight: "bold",
    textAlign: "center",
    outline: "none",
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center px-4"
      style={{
        background: `
          radial-gradient(ellipse at 50% 40%, rgba(30, 84, 183, 0.35) 0%, transparent 65%),
          linear-gradient(160deg, ${cor.brand950} 0%, ${cor.brand900} 40%, ${cor.brand900} 60%, ${cor.brand950} 100%)
        `,
      }}
    >
      <div className="w-full max-w-sm rounded-2xl px-5 py-6" style={glassBg}>
        {/* Logo */}
        <div className="flex justify-center mb-4">
          <img
            src="/images/logo-globaloffice-login.png"
            alt="Global Office"
            className="object-contain"
            style={{ height: "86px" }}
          />
        </div>

        {/* Icon + title */}
        <div className="flex flex-col items-center mb-4">
          <div
            className="w-12 h-12 rounded-full flex items-center justify-center mb-3"
            style={{ background: "rgba(30,84,183,0.25)", border: "1px solid rgba(100,160,255,0.3)" }}
          >
            <ShieldCheck size={22} style={{ color: cor.brand300 }} />
          </div>
          <p className="text-xs font-semibold tracking-widest" style={{ color: cor.brand300, letterSpacing: "0.2em" }}>
            VERIFICACAO EM 2 ETAPAS
          </p>
        </div>

        <p className="text-center text-xs mb-5" style={{ color: cor.brand200 }}>
          Digite o código de 6 dígitos enviado para o seu e-mail.
        </p>

        {error && (
          <div
            className="text-xs rounded-lg p-2.5 mb-4 text-center"
            style={{ background: "rgba(239,68,68,0.15)", border: "1px solid rgba(239,68,68,0.3)", color: cor.error300 }}
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          {/* 6 digit inputs */}
          <div className="flex justify-center gap-2 mb-5">
            {digits.map((d, i) => (
              <input
                key={i}
                ref={(el) => { inputRefs.current[i] = el; }}
                type="text"
                inputMode="numeric"
                maxLength={2}
                value={d}
                onChange={(e) => handleDigitChange(i, e.target.value)}
                onKeyDown={(e) => handleKeyDown(i, e)}
                onPaste={i === 0 ? handlePaste : undefined}
                disabled={isLoading}
                style={digitInputStyle}
              />
            ))}
          </div>

          {/* Timer */}
          <p className="text-center text-xs mb-5" style={{ color: secondsLeft <= 60 ? cor.error300 : cor.brand200 }}>
            {secondsLeft > 0
              ? `Código válido por ${formatTimer(secondsLeft)}`
              : "Código expirado. Volte e faça login novamente."}
          </p>

          <button
            type="submit"
            disabled={isLoading || secondsLeft <= 0}
            className="w-full py-2 rounded-lg font-bold text-sm text-white uppercase tracking-widest transition flex items-center justify-center gap-2 mb-2"
            style={{
              background: isLoading || secondsLeft <= 0 ? cor.brand700 : `linear-gradient(135deg, ${cor.brand600} 0%, ${cor.brand500} 100%)`,
              cursor: isLoading || secondsLeft <= 0 ? "not-allowed" : "pointer",
              boxShadow: "0 2px 12px rgba(30,84,183,0.4)",
            }}
          >
            {isLoading ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" />
                Verificando...
              </>
            ) : (
              "VERIFICAR"
            )}
          </button>

          <button
            type="button"
            onClick={onBack}
            disabled={isLoading}
            className="w-full py-2 rounded-lg font-bold text-sm uppercase tracking-widest transition"
            style={{ color: cor.brand200, border: "1px solid rgba(100,160,255,0.25)", background: "transparent" }}
          >
            VOLTAR
          </button>
        </form>
      </div>
    </div>
  );
};

/* ─── Main LoginPage ─── */
export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

  const [step, setStep] = useState<"login" | "otp">("login");
  const [twoFAToken, setTwoFAToken] = useState("");

  const [cnpj, setCnpj] = useState("");
  const [loginStr, setLoginStr] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [recaptchaToken, setRecaptchaToken] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [showForgot, setShowForgot] = useState(false);
  const [iframeModal, setIframeModal] = useState<{ url: string; title: string } | null>(null);

  const successMessage = (location.state as any)?.successMessage as string | undefined;
  const recaptchaRef = useRef<ReCAPTCHA>(null);
  // Sempre redireciona para o dashboard ao fazer login, independente da última página visitada

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!recaptchaToken && !RECAPTCHA_DISABLED) {
      setError("Por favor, confirme que você não é um robô.");
      return;
    }
    setIsLoading(true);
    try {
      await login(cnpj.replace(/\D/g, ""), loginStr, password, recaptchaToken ?? undefined);
      navigate("/dashboard", { replace: true });
    } catch (err: any) {
      // 2FA required — switch to OTP step
      if (err && err.requires2FA && err.twoFAToken) {
        setTwoFAToken(err.twoFAToken);
        setStep("otp");
        return;
      }
      setError(getErrorMessage(err));
      recaptchaRef.current?.reset();
      setRecaptchaToken(null);
    } finally {
      setIsLoading(false);
    }
  };

  // Render OTP step when 2FA is required
  if (step === "otp") {
    return (
      <OtpStep
        twoFAToken={twoFAToken}
        onBack={() => {
          setStep("login");
          setError("");
        }}
        onSuccess={() => navigate("/dashboard", { replace: true })}
      />
    );
  }

  const inputStyle: React.CSSProperties = {
    background: "rgba(255,255,255,0.07)",
    border: "1px solid rgba(100,160,255,0.2)",
    color: "white",
  };

  return (
    <>
      {/* Full-screen background */}
      <div
        className="min-h-screen flex items-center justify-center px-4"
        style={{
          background: `
            radial-gradient(ellipse at 50% 40%, rgba(30, 84, 183, 0.35) 0%, transparent 65%),
            linear-gradient(160deg, ${cor.brand950} 0%, ${cor.brand900} 40%, ${cor.brand900} 60%, ${cor.brand950} 100%)
          `,
        }}
      >
        {/* Glassmorphism card */}
        <div
          className="w-full max-w-sm rounded-2xl px-5 py-5"
          style={{
            background: "rgba(8, 25, 65, 0.72)",
            border: "1px solid rgba(100, 160, 255, 0.18)",
            backdropFilter: "blur(18px)",
            WebkitBackdropFilter: "blur(18px)",
            boxShadow: "0 8px 40px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.05)",
          }}
        >
          {/* Logo */}
          <div className="flex justify-center mb-4">
            <img
              src="/images/logo-globaloffice-login.png"
              alt="Global Office"
              className="object-contain"
              style={{ height: "86px" }}
            />
          </div>

          {/* Title */}
          <p className="text-center text-xs font-semibold tracking-widest mb-4"
            style={{ color: cor.brand300, letterSpacing: "0.2em" }}>
            ACESSO AO SISTEMA
          </p>

          {/* Error / success banners */}
          {successMessage && !error && (
            <div className="text-xs rounded-lg p-2.5 mb-4 text-center"
              style={{ background: "rgba(34,197,94,0.15)", border: "1px solid rgba(34,197,94,0.3)", color: cor.success300 }}>
              {successMessage}
            </div>
          )}
          {error && (
            <div className="text-xs rounded-lg p-2.5 mb-4 text-center"
              style={{ background: "rgba(239,68,68,0.15)", border: "1px solid rgba(239,68,68,0.3)", color: cor.error300 }}>
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3" autoComplete="off">
            {/* CPF / CNPJ */}
            <div className="relative">
              <Building2 size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2" style={{ color: cor.brand300 }} />
              <input
                type="text"
                value={cnpj}
                onChange={(e) => {
                  const rawNew = e.target.value.replace(/\D/g, "");
                  const rawOld = cnpj.replace(/\D/g, "");
                  if (rawNew.length === rawOld.length && e.target.value.length < cnpj.length) {
                    setCnpj(formatCpfCnpj(rawNew.slice(0, -1)));
                  } else {
                    setCnpj(formatCpfCnpj(e.target.value));
                  }
                }}
                placeholder="CNPJ da Empresa"
                required
                disabled={isLoading}
                autoComplete="off"
                name="cnpj-empresa"
                className="w-full pl-8 pr-3 py-2 rounded-lg text-sm placeholder-blue-300 focus:outline-none focus:ring-1 focus:ring-blue-500 transition"
                style={inputStyle}
              />
            </div>

            {/* Usuário */}
            <div className="relative">
              <User size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2" style={{ color: cor.brand300 }} />
              <input
                type="text"
                value={loginStr}
                onChange={(e) => setLoginStr(e.target.value)}
                placeholder="Usuário"
                required
                disabled={isLoading}
                autoComplete="off"
                name="usuario-sistema"
                className="w-full pl-8 pr-3 py-2 rounded-lg text-sm placeholder-blue-300 focus:outline-none focus:ring-1 focus:ring-blue-500 transition"
                style={inputStyle}
              />
            </div>

            {/* Senha */}
            <div className="relative">
              <Lock size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2" style={{ color: cor.brand300 }} />
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Senha"
                required
                disabled={isLoading}
                autoComplete="new-password"
                name="senha-sistema"
                className="w-full pl-8 pr-9 py-2 rounded-lg text-sm placeholder-blue-300 focus:outline-none focus:ring-1 focus:ring-blue-500 transition"
                style={inputStyle}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2"
                style={{ color: cor.brand300 }}
              >
                {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
            </div>

            {/* Política de privacidade */}
            <p className="text-xs text-center" style={{ color: cor.brand200 }}>
              Confirmando o acesso, você declara estar de acordo com a nossa{" "}
              <span
                className="underline cursor-pointer"
                onClick={() => setIframeModal({ url: "https://www.globalofficeweb.com.br/politicadeprivacidade", title: "POLÍTICA DE PRIVACIDADE" })}
              >Política de Privacidade</span>.
            </p>

            {/* "Não sou um robô" (reCAPTCHA) — logo acima do botão Entrar */}
            {!RECAPTCHA_DISABLED && (
              <div className="flex justify-center py-0.5" data-testid="nao-sou-robo">
                <div style={{ borderRadius: "4px", overflow: "hidden", opacity: 0.92 }}>
                  <ReCAPTCHA
                    ref={recaptchaRef}
                    sitekey={RECAPTCHA_SITE_KEY}
                    hl="pt-BR"
                    theme="dark"
                    onChange={(token) => setRecaptchaToken(token)}
                    onExpired={() => setRecaptchaToken(null)}
                  />
                </div>
              </div>
            )}

            {/* Botão Entrar */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-2 rounded-lg font-bold text-sm text-white uppercase tracking-widest transition flex items-center justify-center gap-2"
              style={{
                background: isLoading ? cor.brand700 : `linear-gradient(135deg, ${cor.brand600} 0%, ${cor.brand500} 100%)`,
                cursor: isLoading ? "not-allowed" : "pointer",
                boxShadow: "0 2px 12px rgba(30,84,183,0.4)",
              }}
            >
              {isLoading ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" />
                  Entrando...
                </>
              ) : (
                "ENTRAR"
              )}
            </button>

            {/* Botão Esqueci a senha */}
            <button
              type="button"
              onClick={() => setShowForgot(true)}
              className="w-full py-2 rounded-lg font-bold text-sm uppercase tracking-widest transition"
              style={{
                color: cor.brand200,
                border: "1px solid rgba(100,160,255,0.25)",
                background: "transparent",
              }}
            >
              ESQUECI A SENHA
            </button>
          </form>

          {/* Link funcionalidades */}
          <div className="text-center mt-3">
            <span
              className="text-xs cursor-pointer"
              style={{ color: cor.brand300 }}
              onClick={() => setIframeModal({ url: "https://www.globalofficeweb.com.br/apresentacaoglobaloffice", title: "CONHEÇA O GLOBAL OFFICE" })}
            >
              + Conheça as funcionalidades do Global Office
            </span>
          </div>
        </div>
      </div>

      {showForgot && <ForgotPasswordModal onClose={() => setShowForgot(false)} />}
      {iframeModal && (
        <IframeModal
          url={iframeModal.url}
          title={iframeModal.title}
          onClose={() => setIframeModal(null)}
        />
      )}
    </>
  );
};

export default LoginPage;
