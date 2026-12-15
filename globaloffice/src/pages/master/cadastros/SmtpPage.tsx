/*
 * SmtpPage — configuração de servidor SMTP
 * Rota: /cadastros/smtp
 * Campos: remetente, nome, host, porta, usuário, senha (toggle), cópia automática
 * Seções: Configurações + ações (Testar, Confirmar, Apagar)
 * Testar: abre modal para informar destinatário, envia email de teste real
 */

import React, { useState, useEffect, useRef } from "react";
import { Eye, EyeOff, Loader2, Mail, X, Send, Eraser } from "lucide-react";
import { inputCls, labelCls } from '../../../styles/form';
import { api } from '../../../services/api';
import { useToast } from '../../../hooks/useToast';
import { Toast } from '../../../components/common/Toast';

interface SmtpConfig {
  remetente: string;
  nomePadrao: string;
  host: string;
  porta: string;
  usuario: string;
  senha: string;
  copiaAutomatica: boolean;
  ignorarCertificado: boolean;
}

const emptyConfig: SmtpConfig = {
  remetente: "",
  nomePadrao: "",
  host: "",
  porta: "587",
  usuario: "",
  senha: "",
  copiaAutomatica: false,
  ignorarCertificado: false,
};

const SmtpPage: React.FC = () => {
  const [config, setConfig] = useState<SmtpConfig>(emptyConfig);
  const [showPassword, setShowPassword] = useState(false);
  const [loadMsg, setLoadMsg] = useState("");
  const [saving, setSaving] = useState(false);
  const [showTestModal, setShowTestModal] = useState(false);
  const [destinatario, setDestinatario] = useState("");
  const [testing, setTesting] = useState(false);
  const emailInputRef = useRef<HTMLInputElement>(null);
  const { toast, showToast } = useToast();

  useEffect(() => {
    const load = async () => {
      try {
        const res = await api.get('/v1/smtp');
        const data = res.data?.data ?? res.data;
        setConfig({ ...emptyConfig, ...data });
      } catch {
        setLoadMsg("Não foi possível carregar a configuração.");
      }
    };
    load();
  }, []);

  useEffect(() => {
    if (showTestModal) {
      setTimeout(() => emailInputRef.current?.focus(), 50);
    }
  }, [showTestModal]);

  const set = (field: keyof SmtpConfig) => (
    e: React.ChangeEvent<HTMLInputElement>
  ) =>
    setConfig((prev) => ({
      ...prev,
      [field]: field === "copiaAutomatica" ? (e.target as HTMLInputElement).checked : e.target.value,
    }));

  const handleOpenTestModal = () => {
    if (!config.host) {
      showToast('error', 'Preencha e salve a configuração SMTP antes de testar.');
      return;
    }
    setDestinatario("");
    setShowTestModal(true);
  };

  const handleSendTest = async () => {
    if (!destinatario.trim()) {
      showToast('error', 'Informe o e-mail do destinatário.');
      return;
    }
    setTesting(true);
    try {
      const res = await api.post('/v1/smtp/test', {
        destinatario: destinatario.trim(),
        host: config.host,
        porta: Number(config.porta) || 587,
        usuario: config.usuario,
        senha: config.senha,
        remetente: config.remetente,
        nomePadrao: config.nomePadrao,
        ignorarCertificado: config.ignorarCertificado,
      });
      const msg = res.data?.data?.message ?? res.data?.message ?? 'E-mail de teste enviado!';
      showToast('success', msg);
      setShowTestModal(false);
    } catch (err: any) {
      const errMsg = err?.response?.data?.message || err?.response?.data?.errors?.[0] || "Falha ao enviar e-mail de teste.";
      showToast('error', errMsg);
    } finally {
      setTesting(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await api.put('/v1/smtp', config);
      showToast('success', 'Configuração SMTP atualizada com sucesso!');
    } catch (err: any) {
      showToast('error', err?.response?.data?.message || "Erro ao salvar. Tente novamente.");
    } finally {
      setSaving(false);
    }
  };

  const handleClear = () => {
    setConfig(emptyConfig);
  };

  return (
    <div>
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      {/* Modal de teste */}
      {showTestModal && (
        <div className="fixed inset-0 z-janela flex items-center justify-center">
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            onClick={() => !testing && setShowTestModal(false)}
          />
          <div className="relative bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-md mx-4 p-6">
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 bg-brand-100 dark:bg-brand-900/20 rounded-xl flex items-center justify-center">
                  <Send size={17} className="text-brand-600" />
                </div>
                <h2 className="text-base font-semibold text-gray-800 dark:text-white">
                  Enviar e-mail de teste
                </h2>
              </div>
              <button aria-label="Fechar"
                onClick={() => !testing && setShowTestModal(false)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition"
              >
                <X size={20} />
              </button>
            </div>

            <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
              Informe o e-mail do destinatário. O sistema enviará uma mensagem de teste usando as configurações SMTP atuais.
            </p>

            <div className="mb-5">
              <label htmlFor="smtp-e-mail-do-destinatario" className={labelCls}>E-mail do destinatário</label>
              <input id="smtp-e-mail-do-destinatario"
                ref={emailInputRef}
                type="email"
                value={destinatario}
                onChange={(e) => setDestinatario(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSendTest()}
                placeholder="destinatario@email.com"
                className={inputCls}
                disabled={testing}
              />
            </div>

            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setShowTestModal(false)}
                disabled={testing}
                className="px-4 py-2 border border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700 rounded-xl transition text-sm font-medium"
              >
                Cancelar
              </button>
              <button
                onClick={handleSendTest}
                disabled={testing || !destinatario.trim()}
                className="flex items-center gap-2 px-4 py-2 bg-brand-600 hover:bg-brand-700 disabled:bg-brand-400 text-white rounded-xl transition text-sm font-medium"
              >
                {testing ? (
                  <><Loader2 size={15} className="animate-spin" /> Enviando...</>
                ) : (
                  <><Send size={15} /> Enviar teste</>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="mb-6 flex items-center gap-3">
        <div className="w-10 h-10 bg-brand-100 dark:bg-brand-900/20 rounded-xl flex items-center justify-center">
          <Mail size={20} className="text-brand-600" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">Configuração de SMTP</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            Configure o servidor de envio de e-mail do sistema
          </p>
        </div>
      </div>

      {loadMsg && (
        <div className="mb-4 bg-yellow-50 dark:bg-yellow-900/20 text-yellow-700 dark:text-yellow-400 text-sm rounded-xl p-3">
          {loadMsg}
        </div>
      )}

      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-6 max-w-2xl space-y-5">
        <h2 className="text-base font-semibold text-gray-700 dark:text-gray-300 border-b border-gray-100 dark:border-gray-700 pb-3">
          Configurações
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="smtp-remetente-padrao" className={labelCls}>Remetente padrão</label>
            <input id="smtp-remetente-padrao"
              type="email"
              value={config.remetente}
              onChange={set("remetente")}
              placeholder="email@dominio.com"
              className={inputCls}
            />
          </div>
          <div>
            <label htmlFor="smtp-nome-padrao" className={labelCls}>Nome padrão</label>
            <input id="smtp-nome-padrao"
              type="text"
              value={config.nomePadrao}
              onChange={set("nomePadrao")}
              placeholder="Nome exibido no e-mail"
              className={inputCls}
            />
          </div>
          <div>
            <label htmlFor="smtp-host-smtp" className={labelCls}>Host SMTP</label>
            <input id="smtp-host-smtp"
              type="text"
              value={config.host}
              onChange={set("host")}
              placeholder="smtp.gmail.com"
              className={inputCls}
            />
          </div>
          <div>
            <label htmlFor="smtp-porta" className={labelCls}>Porta</label>
            <input id="smtp-porta"
              type="number"
              value={config.porta}
              onChange={set("porta")}
              placeholder="587"
              className={inputCls}
            />
          </div>
          <div>
            <label htmlFor="smtp-usuario" className={labelCls}>Usuário</label>
            <input id="smtp-usuario"
              type="text"
              value={config.usuario}
              onChange={set("usuario")}
              placeholder="usuário de autenticação"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Senha</label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                value={config.senha}
                onChange={set("senha")}
                placeholder="••••••••"
                autoComplete="new-password"
                className={inputCls + " pr-10 !bg-gray-50 dark:!bg-gray-700"}
              />
              <button
                type="button"
                onClick={() => setShowPassword((p) => !p)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>
        </div>

        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={config.copiaAutomatica}
            onChange={(e) =>
              setConfig((prev) => ({ ...prev, copiaAutomatica: e.target.checked }))
            }
            className="w-4 h-4 text-brand-600 rounded focus:ring-brand-500"
          />
          <span className="text-sm text-gray-700 dark:text-gray-300">
            Cópia automática para remetente
          </span>
        </label>

        <div>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={config.ignorarCertificado}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, ignorarCertificado: e.target.checked }))
              }
              aria-describedby="smtp-certificado-ajuda"
              className="w-4 h-4 text-brand-600 rounded focus:ring-brand-500"
            />
            <span className="text-sm text-gray-700 dark:text-gray-300">
              Aceitar certificado não confirmado (não recomendado)
            </span>
          </label>
          <p id="smtp-certificado-ajuda" className="mt-1 ml-6 text-xs text-gray-500 dark:text-gray-400">
            Marque só se o teste falhar por causa do certificado do servidor (servidor próprio ou certificado vencido).
          </p>
        </div>

        <div className="flex flex-wrap gap-3 pt-2">
          <button
            onClick={handleOpenTestModal}
            disabled={saving}
            className="flex items-center gap-2 px-4 py-2 border border-brand-600 text-brand-600 hover:bg-brand-50 dark:hover:bg-brand-900/20 rounded-xl transition text-sm font-medium"
          >
            <Send size={15} />
            Testar configuração
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-2 px-4 py-2 bg-brand-600 hover:bg-brand-700 disabled:bg-brand-400 text-white rounded-xl transition text-sm font-medium"
          >
            {saving && <Loader2 size={15} className="animate-spin" />}
            Confirmar atualização
          </button>
          <button
            onClick={handleClear}
            className="flex items-center gap-2 px-4 py-2 border border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700 rounded-xl transition text-sm font-medium"
          >
            <Eraser size={15} /> Apagar campos
          </button>
        </div>
      </div>
    </div>
  );
};

export default SmtpPage;
