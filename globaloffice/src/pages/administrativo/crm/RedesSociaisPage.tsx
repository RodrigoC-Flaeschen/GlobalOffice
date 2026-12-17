/*
 * RedesSociaisPage — Administrativo > CRM > Redes Sociais (módulo exclusivo).
 * Formulário do site entrando como lead (endereço autorizado + chave), quem recebe os
 * leads que chegam (responsável padrão ou rodízio) e o quadro do Facebook/Instagram,
 * que ainda não está disponível. Rota: /administrativo/crm/redes-sociais.
 */
import { useCallback, useEffect, useState } from "react";
import { Camera, Copy, Globe, KeyRound, Lock, Scale, Users } from "lucide-react";
import { checkboxCls, inputCls, labelCls, selectCls } from "../../../styles/form";
import { api, getErrorMessage } from "../../../services/api";
import { useToast } from "../../../hooks/useToast";
import { useConfirmDialog } from "../../../hooks/useConfirmDialog";
import { usePermission } from "../../../hooks/usePermission";
import { Toast } from "../../../components/common/Toast";
import { ConfirmDialog } from "../../../components/common/ConfirmDialog";
import { Botao } from "../../../components/ui/Botao";
import { ErroCarregamento } from "../../../components/ui/ErroCarregamento";
import { corpo, type Usuario } from "./comum";

interface Config {
  distribuicao: "fixo" | "rodizio";
  responsavelPadraoId: string | null;
  rodizio: string[];
  siteUrl: string | null;
  siteChave: boolean;
  siteChaveEm: string | null;
  siteRecebidos: number;
}

const cardCls = "bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm";
const cardTituloCls = "flex items-center gap-2 px-4 py-3 border-b border-gray-100 dark:border-gray-700 text-base font-semibold text-gray-800 dark:text-white";
const dataHora = (iso: string | null) => (iso ? new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "-");

/** Endereço público que o site chama (a API pode estar em outro endereço que o app). */
function enderecoDeEnvio() {
  const base = new URL(api.defaults.baseURL ?? "/api", window.location.origin).href.replace(/\/$/, "");
  return `${base}/v1/crm/entrada/site`;
}

function Linhas({ itens }: { itens: [string, React.ReactNode][] }) {
  return (
    <table className="w-full text-sm">
      <tbody>
        {itens.map(([rotulo, valor]) => (
          <tr key={rotulo} className="border-b border-gray-100 dark:border-gray-700 last:border-0">
            <th scope="row" className="w-1/3 py-1.5 pr-3 text-left font-normal text-gray-500 dark:text-gray-400">{rotulo}</th>
            <td className="py-1.5 text-gray-800 dark:text-gray-100 break-all">{valor}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const Selo = ({ ok, children }: { ok: boolean; children: React.ReactNode }) => (
  <span className={ok ? "rounded px-2 py-0.5 text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300" : "rounded px-2 py-0.5 text-xs font-medium bg-gray-200 text-gray-700 dark:bg-gray-700 dark:text-gray-200"}>
    {children}
  </span>
);

export default function RedesSociaisPage() {
  const pode = usePermission("crm-redes");
  const { toast, showToast } = useToast();
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();
  const [cfg, setCfg] = useState<Config | null>(null);
  const [form, setForm] = useState<Omit<Config, "siteChave" | "siteChaveEm" | "siteRecebidos"> | null>(null);
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [erroCarga, setErroCarga] = useState(false);
  const [gravando, setGravando] = useState(false);
  const [chaveNova, setChaveNova] = useState("");

  const aplicar = (c: Config) => {
    setCfg(c);
    setForm({ distribuicao: c.distribuicao, responsavelPadraoId: c.responsavelPadraoId, rodizio: c.rodizio, siteUrl: c.siteUrl });
  };

  const carregar = useCallback(async () => {
    setErroCarga(false);
    try {
      aplicar(corpo<Config>(await api.get("/v1/crm/redes")));
    } catch {
      setErroCarga(true);
    }
  }, []);

  useEffect(() => {
    void carregar();
    api.get("/v1/users", { params: { limit: 100 } })
      .then((res) => {
        const c = corpo<Usuario[] | { data: Usuario[] }>(res);
        const lista = Array.isArray(c) ? c : c?.data ?? [];
        setUsuarios([...lista].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")));
      })
      .catch(() => setUsuarios([]));
  }, [carregar]);

  const gravar = async (mensagem = "Configuração gravada.") => {
    if (!form) return false;
    setGravando(true);
    try {
      aplicar(corpo<Config>(await api.put("/v1/crm/redes", { ...form, siteUrl: form.siteUrl?.trim() || null })));
      if (mensagem) showToast("success", mensagem);
      return true;
    } catch (err) {
      showToast("error", getErrorMessage(err));
      return false;
    } finally {
      setGravando(false);
    }
  };

  const gerarChave = () => {
    const gerar = async () => {
      if (!(await gravar(""))) return;
      try {
        const r = corpo<Config & { chave: string }>(await api.post("/v1/crm/redes/chave-site"));
        setChaveNova(r.chave);
        aplicar(r);
        showToast("success", "Chave gerada. Copie agora: ela não aparece de novo.");
      } catch (err) {
        showToast("error", getErrorMessage(err));
      }
    };
    if (!cfg?.siteChave) return void gerar();
    askConfirm({
      title: "Gerar nova chave",
      message: "A chave atual deixa de funcionar na hora. Quem cuida do site vai precisar trocar pela nova. Continuar?",
      confirmLabel: "Gerar nova chave",
      variant: "primary",
      onConfirm: async () => {
        closeDialog();
        await gerar();
      },
    });
  };

  const desativarChave = () =>
    askConfirm({
      title: "Desativar chave",
      message: "O formulário do site para de criar leads até uma chave nova ser gerada. Continuar?",
      confirmLabel: "Desativar",
      variant: "danger",
      onConfirm: async () => {
        try {
          aplicar(corpo<Config>(await api.delete("/v1/crm/redes/chave-site")));
          setChaveNova("");
          showToast("success", "Chave desativada.");
        } catch (err) {
          showToast("error", getErrorMessage(err));
        } finally {
          closeDialog();
        }
      },
    });

  const copiar = (texto: string) =>
    navigator.clipboard.writeText(texto).then(
      () => showToast("success", "Copiado."),
      () => showToast("error", "Não foi possível copiar. Selecione e copie à mão."),
    );

  if (erroCarga) return <ErroCarregamento oQue="as redes sociais" aoTentarDeNovo={carregar} />;
  if (!cfg || !form) return <p className="text-sm text-gray-500" role="status">Carregando…</p>;

  const envio = enderecoDeEnvio();
  const exemplo = `fetch("${envio}", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    chave: "${chaveNova || "COLE A CHAVE AQUI"}",
    nome: "Nome da pessoa",          // obrigatório
    email: "email@exemplo.com.br",   // e-mail ou celular
    celular: "(51) 99999-9999",
    assunto: "Assunto (opcional)",
    mensagem: "O que a pessoa escreveu (opcional)"
  })
});`;

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <ConfirmDialog open={dialog.open} title={dialog.title} message={dialog.message} confirmLabel={dialog.confirmLabel} variant={dialog.variant} onConfirm={dialog.onConfirm} onCancel={closeDialog} />

      <div>
        <h1 className="text-xl font-semibold text-gray-800 dark:text-white">Redes sociais</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
          Os anúncios com formulário do Facebook e do Instagram e o formulário do site entrando como lead no CRM.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-12 items-start">
        <div className="space-y-4 lg:col-span-7">
          <p role="note" className="rounded-xl bg-sky-500 text-white px-4 py-3 text-sm">
            A conexão com o Facebook e o Instagram estará disponível em breve.
          </p>

          <section className={cardCls} aria-label="Facebook e Instagram">
            <h2 className={cardTituloCls}><Camera size={18} aria-hidden="true" /> Facebook e Instagram (anúncios com formulário)</h2>
            <div className="px-4 py-2">
              <Linhas itens={[
                ["Situação", <Selo ok={false}>Não conectada</Selo>],
                ["Página do Facebook", "-"],
                ["Instagram", "-"],
                ["Conectada em", "-"],
                ["Leads recebidos", "0"],
              ]} />
            </div>
          </section>

          <section className={cardCls} aria-label="Formulário do site">
            <h2 className={cardTituloCls}><Globe size={18} aria-hidden="true" /> Formulário do site</h2>
            <div className="px-4 py-3 space-y-3">
              <p className="text-xs text-gray-500 dark:text-gray-400">
                O cadastro feito no formulário do site da empresa entra no funil como lead, na primeira coluna, e quem recebe
                é definido no quadro "Quem recebe os leads que chegam". Quem cuida do site precisa do endereço de envio e da chave.
              </p>
              <Linhas itens={[
                ["Situação", <Selo ok={cfg.siteChave}>{cfg.siteChave ? "Ativa" : "Sem chave"}</Selo>],
                ["Site autorizado", cfg.siteUrl || "-"],
                ["Chave gerada em", dataHora(cfg.siteChaveEm)],
                ["Cadastros recebidos", String(cfg.siteRecebidos)],
                ["Endereço de envio", <code className="text-xs text-pink-700 dark:text-pink-300">{envio}</code>],
              ]} />
              <div className="max-w-md">
                <label htmlFor="redes-site" className={`${labelCls} block mb-1`}>Endereço do site</label>
                <input id="redes-site" value={form.siteUrl ?? ""} disabled={!pode.canEdit} onChange={(e) => setForm({ ...form, siteUrl: e.target.value })} placeholder="www.suaempresa.com.br" className={inputCls} />
              </div>
              {chaveNova && (
                <div className="rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-900/20 p-3 space-y-2" role="status">
                  <p className="text-sm font-medium text-amber-900 dark:text-amber-200">Chave do site (copie agora: ela não aparece de novo)</p>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 break-all text-xs bg-white dark:bg-gray-900 rounded px-2 py-1">{chaveNova}</code>
                    <Botao variante="secundario" icone={<Copy size={14} />} onClick={() => void copiar(chaveNova)}>Copiar chave</Botao>
                  </div>
                </div>
              )}
              <details className="text-xs text-gray-600 dark:text-gray-300">
                <summary className="cursor-pointer font-medium">Exemplo para quem cuida do site</summary>
                <pre className="mt-2 overflow-x-auto rounded bg-gray-900 text-gray-100 p-3">{exemplo}</pre>
                <Botao variante="secundario" icone={<Copy size={14} />} onClick={() => void copiar(exemplo)}>Copiar exemplo</Botao>
              </details>
              {pode.canEdit && (
                <div className="flex flex-wrap gap-2">
                  <Botao icone={<KeyRound size={16} />} carregando={gravando} onClick={gerarChave}>
                    {cfg.siteChave ? "Gerar nova chave" : "Gerar chave do site"}
                  </Botao>
                  {cfg.siteChave && <Botao variante="secundario" onClick={desativarChave}>Desativar chave</Botao>}
                </div>
              )}
            </div>
          </section>

          <section className={cardCls} aria-label="Quem recebe os leads que chegam">
            <h2 className={cardTituloCls}><Users size={18} aria-hidden="true" /> Quem recebe os leads que chegam</h2>
            <div className="px-4 py-3 grid gap-4 md:grid-cols-2">
              <div className="space-y-3">
                <div>
                  <label htmlFor="redes-distribuicao" className={`${labelCls} block mb-1`}>Como distribuir</label>
                  <select id="redes-distribuicao" value={form.distribuicao} disabled={!pode.canEdit} onChange={(e) => setForm({ ...form, distribuicao: e.target.value as Config["distribuicao"] })} className={selectCls}>
                    <option value="fixo">Responsável padrão (sempre o mesmo)</option>
                    <option value="rodizio">Rodízio entre os usuários marcados</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="redes-padrao" className={`${labelCls} block mb-1`}>Responsável padrão</label>
                  <select id="redes-padrao" value={form.responsavelPadraoId ?? ""} disabled={!pode.canEdit} onChange={(e) => setForm({ ...form, responsavelPadraoId: e.target.value || null })} className={selectCls}>
                    <option value="">(nenhum - avisa os gerentes)</option>
                    {usuarios.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
                  </select>
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  No rodízio, cada lead novo vai para o próximo usuário marcado. Sem ninguém disponível, vai para o responsável
                  padrão; sem responsável padrão, todos os gerentes são avisados no sininho e por e-mail, e o lead fica sem responsável no funil.
                </p>
              </div>
              <fieldset>
                <legend className={`${labelCls} block mb-1`}>Usuários do rodízio</legend>
                <div className="max-h-56 overflow-y-auto rounded-lg border border-gray-200 dark:border-gray-600 p-2 space-y-1">
                  {usuarios.length === 0 && <p className="text-xs text-gray-400">Nenhum usuário.</p>}
                  {usuarios.map((u) => (
                    <label key={u.id} className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-200">
                      <input
                        type="checkbox"
                        className={checkboxCls}
                        disabled={!pode.canEdit}
                        checked={form.rodizio.includes(u.id)}
                        onChange={(e) => setForm({ ...form, rodizio: e.target.checked ? [...form.rodizio, u.id] : form.rodizio.filter((x) => x !== u.id) })}
                      />
                      {u.nome}
                    </label>
                  ))}
                </div>
              </fieldset>
            </div>
            {pode.canEdit && (
              <div className="flex justify-between gap-2 px-4 py-3 border-t border-gray-100 dark:border-gray-700">
                <Botao carregando={gravando} onClick={() => void gravar()}>Gravar</Botao>
                <Botao variante="secundario" onClick={() => void carregar()}>Atualizar</Botao>
              </div>
            )}
          </section>
        </div>

        <aside className="space-y-4 lg:col-span-5">
          <section className="rounded-xl bg-amber-500 text-white p-4 space-y-2" aria-label="Publicidade da advocacia">
            <h2 className="flex items-center gap-2 text-base font-semibold"><Scale size={18} aria-hidden="true" /> Publicidade da advocacia</h2>
            <p className="text-sm">
              O conteúdo dos anúncios e dos formulários é responsabilidade do escritório e deve seguir as normas de publicidade
              da OAB em vigor (hoje, o Provimento 205/2021 do Conselho Federal): conteúdo informativo e sóbrio, sem oferta de
              serviço jurídico, sem promessa de resultado, sem menção a honorários ou gratuidade e sem captação de clientela.
              O Global Office só recebe o contato de quem pediu e não envia mensagem automática nem disparo em massa. A
              Qualidata não dá parecer sobre o anúncio; na dúvida, consulte a seccional.
            </p>
          </section>
          <section className="rounded-xl bg-sky-500 text-white p-4 space-y-2" aria-label="Proteção de dados">
            <h2 className="flex items-center gap-2 text-base font-semibold"><Lock size={18} aria-hidden="true" /> Proteção de dados (LGPD)</h2>
            <p className="text-sm">
              Os dados dos leads são pessoais e a empresa é a controladora: o formulário precisa apontar a política de
              privacidade da empresa. O que a pessoa escreveu no formulário fica cifrado no Global Office, e o aviso (sininho e e-mail)
              mostra só o nome e a origem do lead.
            </p>
          </section>
          <section className={cardCls} aria-label="O que a empresa precisa ter na Meta">
            <h2 className={cardTituloCls}>O que a empresa precisa ter na Meta</h2>
            <div className="px-4 py-3 text-sm text-gray-700 dark:text-gray-200 space-y-2">
              <ol className="list-decimal pl-5 space-y-1">
                <li>Uma <strong>Página do Facebook</strong> da empresa.</li>
                <li>Uma <strong>conta profissional do Instagram</strong> (empresa ou criador) <strong>ligada a essa Página</strong>.</li>
                <li>As duas dentro do <strong>Portfólio Empresarial</strong> (Business Manager) da empresa.</li>
                <li>Quem for conectar precisa ser <strong>administrador da Página</strong>.</li>
                <li>Os <strong>termos do Lead Ads</strong> aceitos e um <strong>formulário instantâneo</strong> criado no Gerenciador de Anúncios, com o link da política de privacidade da empresa.</li>
              </ol>
              <p className="text-xs text-gray-500 dark:text-gray-400">A conexão com o Facebook e o Instagram chega numa próxima versão.</p>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
