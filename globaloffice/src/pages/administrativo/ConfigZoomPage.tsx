/*
 * ConfigZoomPage — Configurações > Configurar ZOOM.
 * Dados da conta ZOOM do escritório (app "Server-to-Server OAuth") para a agenda criar
 * a reunião virtual sozinha. O Client Secret nunca volta inteiro para a tela.
 * Rota: /administrativo/config/zoom
 */
import { useCallback, useEffect, useState } from "react";
import { isAxiosError } from "axios";
import { Info, Save } from "lucide-react";
import { api, getErrorMessage } from "../../services/api";
import { inputCls, labelCls } from "../../styles/form";
import { Botao } from "../../components/ui/Botao";
import { EsqueletoFormulario } from "../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../components/ui/ErroCarregamento";
import { Toast } from "../../components/common/Toast";
import { useToast } from "../../hooks/useToast";
import { usePermission } from "../../hooks/usePermission";

interface Config { accountId: string; clientId: string; clientSecret: string; ativo: boolean }

export default function ConfigZoomPage() {
  const pode = usePermission("zoom-config");
  const { toast, showToast } = useToast();
  const [form, setForm] = useState<Config | null>(null);
  const [erro, setErro] = useState(false);
  const [erroForm, setErroForm] = useState<string | null>(null);
  const [gravando, setGravando] = useState(false);

  const carregar = useCallback(async () => {
    setErro(false);
    try {
      const r = await api.get("/v1/administrativo/zoom/config");
      setForm((r.data?.data ?? r.data) as Config);
    } catch {
      setErro(true);
    }
  }, []);

  useEffect(() => { void carregar(); }, [carregar]);

  const gravar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setGravando(true);
    setErroForm(null);
    try {
      const r = await api.put("/v1/administrativo/zoom/config", form);
      setForm((r.data?.data ?? r.data) as Config);
      showToast("success", "Configuração do ZOOM gravada.");
    } catch (err) {
      setErroForm(isAxiosError(err) && err.response?.status === 400 ? getErrorMessage(err) : "Erro ao gravar. Tente novamente.");
    } finally {
      setGravando(false);
    }
  };

  if (erro) return <ErroCarregamento oQue="a configuração do ZOOM" aoTentarDeNovo={carregar} />;

  return (
    <div className="space-y-4 max-w-2xl">
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <h1 className="text-xl font-semibold text-gray-800 dark:text-white">Configurar ZOOM</h1>

      <div className="flex items-start gap-3 rounded-xl border border-sky-200 bg-sky-50 p-4 dark:border-sky-800 dark:bg-sky-900/20">
        <Info size={18} className="mt-0.5 shrink-0 text-sky-600" />
        <div className="text-sm text-sky-800 dark:text-sky-200 space-y-1">
          <p>Com o ZOOM ativo, a agenda ganha o botão "Criar no ZOOM", que cria a reunião e preenche o link do compromisso.</p>
          <p>
            No site de desenvolvedores do ZOOM, crie um app do tipo "Server-to-Server OAuth", dê a ele a permissão de criar
            reuniões e copie aqui o Account ID, o Client ID e o Client Secret.
          </p>
        </div>
      </div>

      {!form ? (
        <EsqueletoFormulario campos={3} colunas={1} />
      ) : (
        <form onSubmit={gravar} className="space-y-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-6">
          <div>
            <label htmlFor="zoom-account-id" className={labelCls}>Account ID</label>
            <input id="zoom-account-id" className={inputCls} value={form.accountId} onChange={(e) => setForm({ ...form, accountId: e.target.value })} autoComplete="off" disabled={!pode.canEdit} />
          </div>
          <div>
            <label htmlFor="zoom-client-id" className={labelCls}>Client ID</label>
            <input id="zoom-client-id" className={inputCls} value={form.clientId} onChange={(e) => setForm({ ...form, clientId: e.target.value })} autoComplete="off" disabled={!pode.canEdit} />
          </div>
          <div>
            <label htmlFor="zoom-client-secret" className={labelCls}>Client Secret</label>
            <input id="zoom-client-secret" type="password" className={inputCls} value={form.clientSecret} onChange={(e) => setForm({ ...form, clientSecret: e.target.value })} autoComplete="new-password" disabled={!pode.canEdit} />
            <p className="mt-1 text-xs text-gray-500">Por segurança, mostramos só o final. Deixe como está para manter o atual.</p>
          </div>
          <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
            <input type="checkbox" checked={form.ativo} onChange={(e) => setForm({ ...form, ativo: e.target.checked })} disabled={!pode.canEdit} />
            Usar o ZOOM na agenda
          </label>
          {erroForm && <p role="alert" className="text-sm text-red-600">{erroForm}</p>}
          {pode.canEdit && (
            <div className="flex justify-end">
              <Botao type="submit" carregando={gravando} icone={<Save size={16} />}>Gravar</Botao>
            </div>
          )}
        </form>
      )}
    </div>
  );
}
