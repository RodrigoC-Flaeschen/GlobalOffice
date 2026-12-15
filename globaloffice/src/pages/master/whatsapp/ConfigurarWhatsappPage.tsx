/*
 * ConfigurarWhatsappPage — configuração de integração WhatsApp (Whaticket)
 * Rota: /whatsapp/config
 * Master e tenants com módulo whatsapp: exibe configuração + painel de teste
 * Tenants sem módulo: exibe aviso de serviço não contratado
 */

import React, { useState, useEffect, useCallback, useRef } from "react";
import { MessageCircle, Loader2, Send, Paperclip, X, Eraser } from "lucide-react";
import { inputCls, labelCls } from "../../../styles/form";
import { api } from "../../../services/api";
import { useAuthContext } from "../../../context/AuthContext";
import { useToast } from "../../../hooks/useToast";
import { Toast } from "../../../components/common/Toast";
import { ServicoNaoContratado } from "../../../components/master/ServicoNaoContratado";

interface WhatsappConfig {
  telefone: string;
  token: string;
}

const emptyConfig: WhatsappConfig = { telefone: "", token: "" };

const ConfigurarWhatsappPage: React.FC = () => {
  const { user } = useAuthContext();
  const { toast, showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [config, setConfig] = useState<WhatsappConfig>(emptyConfig);
  const [saving, setSaving] = useState(false);

  // campos do painel de teste
  const [destinatario, setDestinatario] = useState("");
  const [mensagem, setMensagem] = useState("");
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [testing, setTesting] = useState(false);

  const temModulo =
    user?.isMasterTenant || (user?.modules ?? []).includes("whatsapp");

  const load = useCallback(async () => {
    try {
      const res = await api.get("/v1/whatsapp/config");
      const data = res.data?.data ?? res.data;
      setConfig({
        telefone: data?.telefone ?? "",
        token: data?.token ?? "",
      });
    } catch {
      // ainda não configurado
    }
  }, []);

  useEffect(() => {
    if (temModulo) load();
  }, [temModulo, load]);

  if (!temModulo) {
    return <ServicoNaoContratado titulo="Configuração de WhatsApp" />;
  }

  const set = (field: keyof WhatsappConfig) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setConfig((prev) => ({ ...prev, [field]: e.target.value }));

  const handleSave = async () => {
    setSaving(true);
    try {
      await api.put("/v1/whatsapp/config", config);
      showToast("success", "Configuração salva com sucesso!");
    } catch (err: any) {
      showToast("error", err?.response?.data?.message || "Erro ao salvar. Tente novamente.");
    } finally {
      setSaving(false);
    }
  };

  const handleClear = () => setConfig(emptyConfig);

  const handleTest = async () => {
    if (!destinatario.trim()) {
      showToast("error", "Informe o número do destinatário.");
      return;
    }

    setTesting(true);
    try {
      // salva a config antes de testar
      await api.put("/v1/whatsapp/config", config);

      if (arquivo) {
        // envio com arquivo
        const fd = new FormData();
        fd.append("destinatario", destinatario.trim());
        fd.append("arquivo", arquivo);
        if (mensagem.trim()) fd.append("mensagem", mensagem.trim());
        const res = await api.post("/v1/whatsapp/config/test-file", fd, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        showToast("success", res.data?.message || "Arquivo enviado com sucesso!");
      } else {
        // envio de texto
        const res = await api.post("/v1/whatsapp/config/test", {
          destinatario: destinatario.trim(),
          mensagem: mensagem.trim() || undefined,
        });
        showToast("success", res.data?.message || "Mensagem enviada com sucesso!");
      }
      clearTest();
    } catch (err: any) {
      showToast("error", err?.response?.data?.message || "Erro ao enviar mensagem de teste.");
    } finally {
      setTesting(false);
    }
  };

  const clearTest = () => {
    setDestinatario("");
    setMensagem("");
    setArquivo(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleRemoveFile = () => {
    setArquivo(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleDrop = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const file = e.dataTransfer.files?.[0];
    if (file) setArquivo(file);
  };

  const handleDragOver = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <div>
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      {/* Cabeçalho */}
      <div className="mb-6 flex items-center gap-3">
        <div className="w-10 h-10 bg-brand-100 dark:bg-brand-900/20 rounded-xl flex items-center justify-center">
          <MessageCircle size={20} className="text-brand-600" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">
            Configuração de WhatsApp
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            Configure o servidor de envio de mensagens WhatsApp
          </p>
        </div>
      </div>

      {/* Linha com os dois cards lado a lado */}
      <div className="flex flex-wrap gap-6 items-start">

      {/* Card de configurações */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-6 flex-1 min-w-[280px] space-y-5">
        <h2 className="text-base font-semibold text-gray-700 dark:text-gray-300 border-b border-gray-100 dark:border-gray-700 pb-3">
          Configurações
        </h2>

        <div className="space-y-4">
          <div>
            <label htmlFor="configurar-whatsapp-telefone-remetente" className={labelCls}>Telefone remetente</label>
            <input id="configurar-whatsapp-telefone-remetente"
              type="text"
              value={config.telefone}
              onChange={set("telefone")}
              placeholder="5511999999999"
              className={inputCls + " max-w-[200px]"}
            />
          </div>
          <div>
            <label htmlFor="configurar-whatsapp-token" className={labelCls}>Token</label>
            <input id="configurar-whatsapp-token"
              type="text"
              value={config.token}
              onChange={set("token")}
              placeholder="Cole aqui o token de acesso"
              className={inputCls}
            />
          </div>
        </div>

        {/* Botões de configuração */}
        <div className="flex gap-3 flex-wrap pt-2">
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-2 px-4 py-2 bg-brand-600 hover:bg-brand-700 disabled:bg-brand-400 text-white rounded-xl transition text-sm font-medium"
          >
            {saving && <Loader2 size={15} className="animate-spin" />}
            Confirmar configuração
          </button>
          <button
            onClick={handleClear}
            className="flex items-center gap-2 px-4 py-2 border border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700 rounded-xl transition text-sm font-medium"
          >
            <Eraser size={15} /> Apagar campos
          </button>
        </div>
      </div>

      {/* Card de teste de envio */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-6 flex-1 min-w-[280px] space-y-5">
        <h2 className="text-base font-semibold text-gray-700 dark:text-gray-300 border-b border-gray-100 dark:border-gray-700 pb-3">
          Testar envio
        </h2>

        <div className="space-y-4">
          {/* Destinatário */}
          <div>
            <label htmlFor="configurar-whatsapp-destinatario" className={labelCls}>Destinatário</label>
            <input id="configurar-whatsapp-destinatario"
              type="text"
              value={destinatario}
              onChange={(e) => setDestinatario(e.target.value)}
              placeholder="5511999999999"
              className={inputCls + " max-w-[200px]"}
            />
          </div>

          {/* Mensagem */}
          <div>
            <label htmlFor="configurar-whatsapp-mensagem" className={labelCls}>Mensagem</label>
            <textarea id="configurar-whatsapp-mensagem"
              value={mensagem}
              onChange={(e) => setMensagem(e.target.value)}
              placeholder="Digite a mensagem a ser enviada..."
              rows={3}
              className={inputCls + " resize-y min-h-[72px]"}
            />
            {arquivo && mensagem.trim() && (
              <p className="text-xs text-gray-400 mt-1">
                O texto será enviado primeiro, depois o arquivo — duas mensagens separadas.
              </p>
            )}
          </div>

          {/* Arquivo */}
          <div>
            <label className={labelCls}>Arquivo para envio (opcional)</label>
            {arquivo ? (
              <div className="flex items-center gap-2 px-3 py-2 bg-brand-50 dark:bg-brand-900/20 border border-brand-200 dark:border-brand-700 rounded-lg">
                <Paperclip size={14} className="text-brand-600 shrink-0" />
                <span className="text-xs text-brand-700 dark:text-brand-400 truncate flex-1">
                  {arquivo.name}
                </span>
                <button aria-label="Remover"
                  onClick={handleRemoveFile}
                  className="text-brand-500 hover:text-brand-700 shrink-0"
                >
                  <X size={14} />
                </button>
              </div>
            ) : (
              <label
                onDrop={handleDrop}
                onDragOver={handleDragOver}
                className="flex flex-col items-center justify-center gap-1.5 px-4 py-5 border border-dashed border-gray-300 dark:border-gray-600 rounded-lg cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700 hover:border-brand-400 dark:hover:border-brand-500 transition"
              >
                <Paperclip size={18} className="text-gray-400" />
                <span className="text-xs text-gray-500 dark:text-gray-400 text-center">
                  Arraste um arquivo até aqui ou{" "}
                  <span className="text-brand-600 font-medium">clique para selecionar</span>
                </span>
                <span className="text-2xs text-gray-400">PDF, imagem, vídeo e outros</span>
                <input
                  ref={fileInputRef}
                  type="file"
                  className="hidden"
                  onChange={(e) => setArquivo(e.target.files?.[0] ?? null)}
                />
              </label>
            )}
          </div>
        </div>

        {/* Botões do painel de teste */}
        <div className="flex items-center flex-wrap gap-3 pt-2">
          <button
            onClick={handleTest}
            disabled={testing}
            className="flex items-center gap-2 px-4 py-2 border border-brand-600 text-brand-600 hover:bg-brand-50 dark:hover:bg-brand-900/20 disabled:opacity-50 rounded-xl transition text-sm font-medium"
          >
            {testing ? (
              <Loader2 size={15} className="animate-spin" />
            ) : (
              <Send size={15} />
            )}
            Testar configuração
          </button>
          <button
            onClick={clearTest}
            className="flex items-center gap-2 px-4 py-2 border border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700 rounded-xl transition text-sm font-medium"
          >
            <Eraser size={15} /> Apagar campos
          </button>
        </div>
      </div>

      </div>{/* fim da linha de cards */}
    </div>
  );
};

export default ConfigurarWhatsappPage;
