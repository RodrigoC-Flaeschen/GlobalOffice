/*
 * ConfigurarClaudePage — configuração de integração com Claude IA (Anthropic)
 * Rota: /ia/claude
 * Seções: Configurações (email, API key sk-ant-...) + Testar configuração (enviar/receber mensagem)
 */

import React, { useState, useEffect } from "react";
import { Loader2, Cpu, Eraser } from "lucide-react";
import { inputCls, labelCls, textareaCls } from '../../../styles/form';
import { api } from '../../../services/api';

const ConfigurarClaudePage: React.FC = () => {
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [saving, setSaving] = useState(false);
  const [configSuccess, setConfigSuccess] = useState("");
  const [configError, setConfigError] = useState("");

  const [msgEnvio, setMsgEnvio] = useState("");
  const [msgResposta, setMsgResposta] = useState("");
  const [sending, setSending] = useState(false);
  const [testError, setTestError] = useState("");

  useEffect(() => {
    const load = async () => {
      try {
        const res = await api.get('/v1/ia/claude');
        const data = res.data?.data ?? res.data;
        setEmail(data.email || "");
        setToken(data.token || "");
      } catch {
        // mantém vazio
      }
    };
    load();
  }, []);

  const handleSave = async () => {
    setSaving(true);
    setConfigSuccess("");
    setConfigError("");
    try {
      await api.put('/v1/ia/claude', { email, token });
      setConfigSuccess("Configuração salva com sucesso!");
    } catch (err: any) {
      setConfigError(err?.response?.data?.message || "Erro ao salvar. Tente novamente.");
    } finally {
      setSaving(false);
    }
  };

  const handleClearConfig = () => {
    setEmail("");
    setToken("");
    setConfigSuccess("");
    setConfigError("");
  };

  const handleSend = async () => {
    if (!msgEnvio.trim()) return;
    setSending(true);
    setTestError("");
    setMsgResposta("");
    try {
      const res = await api.post('/v1/ia/claude/test', { mensagem: msgEnvio });
      const data = res.data?.data ?? res.data;
      setMsgResposta(data.resposta || data.message || "Sem resposta.");
    } catch (err: any) {
      setTestError(err?.response?.data?.message || "Erro ao enviar mensagem.");
    } finally {
      setSending(false);
    }
  };

  const handleClearTest = () => {
    setMsgEnvio("");
    setMsgResposta("");
    setTestError("");
  };

  return (
    <div>
      <div className="mb-6 flex items-center gap-3">
        <div className="w-10 h-10 bg-orange-100 dark:bg-orange-900/20 rounded-xl flex items-center justify-center">
          <Cpu size={20} className="text-orange-600" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">
            Configuração de Claude IA
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            Integração com a API da Anthropic (Claude)
          </p>
        </div>
      </div>

      <div className="space-y-6">
        {/* Configurações */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-6 space-y-4">
          <h2 className="text-base font-semibold text-gray-700 dark:text-gray-300 border-b border-gray-100 dark:border-gray-700 pb-3">
            Configurações
          </h2>
          <div className="grid grid-cols-[2.2fr_3.15fr_auto] gap-4 items-end">
            <div>
              <label htmlFor="configurar-claude-email-do-contrato" className={labelCls}>eMail do contrato</label>
              <input id="configurar-claude-email-do-contrato"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="email@anthropic.com"
                className={inputCls}
              />
            </div>
            <div>
              <label htmlFor="configurar-claude-api-key-sk-ant" className={labelCls}>API Key (sk-ant-...)</label>
              <input id="configurar-claude-api-key-sk-ant"
                type="text"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="sk-ant-api03-..."
                className={inputCls}
              />
            </div>
            <div className="flex gap-2">
              <button
                onClick={handleSave}
                disabled={saving}
                className="flex items-center gap-2 px-4 py-2 bg-brand-600 hover:bg-brand-700 disabled:bg-brand-400 text-white rounded-xl transition text-sm font-medium whitespace-nowrap"
              >
                {saving && <Loader2 size={15} className="animate-spin" />}
                Confirmar
              </button>
              <button
                onClick={handleClearConfig}
                className="flex items-center gap-2 px-4 py-2 border border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700 rounded-xl transition text-sm font-medium whitespace-nowrap"
              >
                <Eraser size={15} /> Apagar
              </button>
            </div>
          </div>

          {configSuccess && (
            <div className="bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 text-sm rounded-xl p-3">
              {configSuccess}
            </div>
          )}
          {configError && (
            <div className="bg-red-50 dark:bg-red-900/20 text-red-600 text-sm rounded-xl p-3">
              {configError}
            </div>
          )}
        </div>

        {/* Testar configuração */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-6 space-y-4">
          <h2 className="text-base font-semibold text-gray-700 dark:text-gray-300 border-b border-gray-100 dark:border-gray-700 pb-3">
            Testar configuração
          </h2>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="configurar-claude-mensagem-de-envio" className={labelCls}>Mensagem de envio</label>
              <textarea id="configurar-claude-mensagem-de-envio"
                value={msgEnvio}
                onChange={(e) => setMsgEnvio(e.target.value)}
                placeholder="Digite uma mensagem para testar..."
                className={textareaCls}
                style={{ minHeight: '184px' }}
              />
            </div>
            <div>
              <label htmlFor="configurar-claude-mensagem-de-resposta" className={labelCls}>Mensagem de resposta</label>
              <textarea id="configurar-claude-mensagem-de-resposta"
                value={msgResposta}
                readOnly
                placeholder="A resposta do Claude aparecerá aqui..."
                className={textareaCls + " opacity-70 cursor-not-allowed"}
                style={{ minHeight: '184px' }}
              />
            </div>
          </div>

          {testError && (
            <div className="bg-red-50 dark:bg-red-900/20 text-red-600 text-sm rounded-xl p-3">
              {testError}
            </div>
          )}

          <div className="flex gap-3">
            <button
              onClick={handleSend}
              disabled={sending || !msgEnvio.trim()}
              className="flex items-center gap-2 px-4 py-2 bg-brand-600 hover:bg-brand-700 disabled:bg-brand-400 text-white rounded-xl transition text-sm font-medium"
            >
              {sending && <Loader2 size={15} className="animate-spin" />}
              Enviar
            </button>
            <button
              onClick={handleClearTest}
              className="flex items-center gap-2 px-4 py-2 border border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700 rounded-xl transition text-sm font-medium"
            >
              <Eraser size={15} /> Apagar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ConfigurarClaudePage;
