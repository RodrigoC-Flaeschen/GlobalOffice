/*
 * Pasta Automática (Jurídico): regras que numeram sozinhas a pasta do processo.
 * Pasta = prefixo + número com zeros à esquerda (ex.: PJ-003142). A regra marcada
 * como padrão é a usada no cadastro de processos; só uma pode ser a padrão.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { FolderCog, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import {
  inputCls, labelCls, iconBtnCls, checkboxCls, checkLabelCls, formAlertCls,
  modalOverlayCls, modalBoxCls, modalHeaderCls, modalTitleCls, modalFooterCls,
  searchInputCls, thCls, tdCls, thIdCls, tdIdCls, thAcoesCls, tdAcoesCls, trRowCls, tableCardCls,
} from "../../styles/form";
import { api, getErrorMessage } from "../../services/api";
import { useToast } from "../../hooks/useToast";
import { useConfirmDialog } from "../../hooks/useConfirmDialog";
import { useErrosCampos } from "../../hooks/useErrosCampos";
import { Toast } from "../../components/common/Toast";
import { ConfirmDialog } from "../../components/common/ConfirmDialog";
import { IdBadge } from "../../components/common/IdBadge";
import { Botao } from "../../components/ui/Botao";
import { Janela } from "../../components/ui/Janela";
import { EsqueletoTabela } from "../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../components/ui/ErroCarregamento";
import { ListaVazia } from "../../components/ui/ListaVazia";
import { EtiquetaStatus } from "../../components/ui/EtiquetaStatus";
import { MensagemCampo } from "../../components/ui/MensagemCampo";
import { ThOrdenavel } from "../../components/ui/ThOrdenavel";
import { useOrdenacao } from "../../hooks/useOrdenacao";
import { usePermission } from "../../hooks/usePermission";

interface Regra {
  id: number;
  prefixo: string;
  contador: number;
  tamanho: number;
  detalhamento: string | null;
  padrao: boolean;
}

/** Mesmo formato do servidor (backend/.../formatar-pasta.ts). */
const formatarPasta = (prefixo: string, numero: number, tamanho: number) =>
  `${prefixo}${String(numero).padStart(tamanho, "0")}`;

const soDigitos = (v: string) => v.replace(/\D/g, "");

export default function PastaAutomaticaPage() {
  const [regras, setRegras] = useState<Regra[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erroCarga, setErroCarga] = useState(false);
  const [janela, setJanela] = useState<{ regra: Regra | null } | null>(null);
  const [busca, setBusca] = useState("");
  const { toast, showToast } = useToast();
  const pode = usePermission("pasta-automatica");
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErroCarga(false);
    try {
      const res = await api.get("/v1/juridico/pastas-automaticas");
      const d = res.data?.data ?? res.data;
      setRegras(Array.isArray(d) ? d : []);
    } catch {
      setErroCarga(true);
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => { carregar(); }, [carregar]);

  const excluir = (r: Regra) =>
    askConfirm({
      title: "Excluir regra",
      message: r.padrao
        ? "Esta é a regra padrão. Sem ela, a pasta dos novos processos terá de ser digitada. Excluir mesmo assim?"
        : `Excluir a regra "${r.detalhamento || r.prefixo || r.id}"?`,
      confirmLabel: "Excluir",
      variant: "danger",
      onConfirm: async () => {
        try {
          await api.delete(`/v1/juridico/pastas-automaticas/${r.id}`);
          showToast("success", "Regra excluída.");
          carregar();
        } catch {
          showToast("error", "Não foi possível excluir. Tente novamente.");
        } finally {
          closeDialog();
        }
      },
    });

  const padrao = regras.find((r) => r.padrao);
  const filtradas = useMemo(() => {
    const q = busca.trim().toLowerCase();
    if (!q) return regras;
    return regras.filter((r) => [r.prefixo, r.detalhamento, String(r.id), formatarPasta(r.prefixo, r.contador, r.tamanho)].some((t) => t?.toLowerCase().includes(q)));
  }, [regras, busca]);
  const ordem = useOrdenacao(filtradas);

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <ConfirmDialog open={dialog.open} title={dialog.title} message={dialog.message} confirmLabel={dialog.confirmLabel} variant={dialog.variant} onConfirm={dialog.onConfirm} onCancel={closeDialog} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">Pasta Automática</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {padrao
              ? <>Próxima pasta dos novos processos: <strong className="tabular-nums text-gray-700 dark:text-gray-200">{formatarPasta(padrao.prefixo, padrao.contador + 1, padrao.tamanho)}</strong></>
              : "Nenhuma regra padrão: a pasta dos novos processos será digitada."}
          </p>
        </div>
        {pode.canCreate && <Botao icone={<Plus size={16} />} onClick={() => setJanela({ regra: null })}>Novo</Botao>}
      </div>

      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input type="text" aria-label="Pesquisar regras" placeholder="Pesquisar por prefixo ou detalhamento..." value={busca} onChange={(e) => setBusca(e.target.value)} className={searchInputCls} />
        {busca && <button aria-label="Limpar" onClick={() => setBusca("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"><X size={13} /></button>}
      </div>

      <div className={tableCardCls}>
        {carregando ? (
          <EsqueletoTabela colunas={7} linhas={2} />
        ) : erroCarga ? (
          <ErroCarregamento oQue="as regras de pasta" aoTentarDeNovo={carregar} />
        ) : regras.length > 0 && filtradas.length === 0 ? (
          <ListaVazia filtro={{ termo: busca, aoLimpar: () => setBusca("") }} />
        ) : regras.length === 0 ? (
          <ListaVazia icone={<FolderCog size={36} strokeWidth={1.5} />} titulo="Nenhuma regra cadastrada" descricao="Crie uma regra para a pasta dos processos ser numerada sozinha." acao={pode.canCreate ? { rotulo: "Cadastrar regra", aoClicar: () => setJanela({ regra: null }) } : undefined} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  <ThOrdenavel ordem={ordem} campo="prefixo" className={thCls}>Prefixo</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="contador" className={`${thCls} text-right`}>Contador</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="tamanho" className={`${thCls} text-right`}>Tamanho</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="detalhamento" className={thCls}>Detalhamento</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="padrao" className={thCls}>Padrão</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="id" className={thIdCls}>Id</ThOrdenavel>
                  <th className={thAcoesCls}>Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {ordem.itens.map((r) => (
                  <tr key={r.id} className={trRowCls}>
                    <td className={tdCls}>{r.prefixo || "—"}</td>
                    <td className={`${tdCls} text-right tabular-nums`}>{r.contador}</td>
                    <td className={`${tdCls} text-right tabular-nums`}>{r.tamanho}</td>
                    <td className={tdCls}>{r.detalhamento || "—"}</td>
                    <td className={tdCls}>{r.padrao ? <EtiquetaStatus status="padrao" tom="sucesso" rotulo="Padrão" /> : "Não"}</td>
                    <td className={tdIdCls}><IdBadge id={r.id} /></td>
                    <td className={tdAcoesCls}>
                      <div className="flex items-center justify-center gap-1">
                        <button onClick={() => setJanela({ regra: r })} className={iconBtnCls} title="Editar" aria-label={`Editar regra ${r.id}`}><Pencil size={15} /></button>
                        {pode.canDelete && <button onClick={() => excluir(r)} className={iconBtnCls} title="Excluir" aria-label={`Excluir regra ${r.id}`}><Trash2 size={15} /></button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {janela && (
        <JanelaRegra
          regra={janela.regra}
          aoFechar={() => setJanela(null)}
          aoGravar={(msg) => { setJanela(null); showToast("success", msg); carregar(); }}
        />
      )}
    </div>
  );
}

function JanelaRegra({ regra, aoFechar, aoGravar }: { regra: Regra | null; aoFechar: () => void; aoGravar: (msg: string) => void }) {
  const pode = usePermission("pasta-automatica");
  const [form, setForm] = useState({
    prefixo: regra?.prefixo ?? "",
    contador: String(regra?.contador ?? 0),
    tamanho: String(regra?.tamanho ?? 6),
    detalhamento: regra?.detalhamento ?? "",
    padrao: regra?.padrao ?? false,
  });
  const [gravando, setGravando] = useState(false);
  const [erro, setErro] = useState("");
  const campos = useErrosCampos();

  const tamanho = Number(form.tamanho);
  const exemplo = tamanho >= 1 && tamanho <= 12 ? formatarPasta(form.prefixo, Number(form.contador || 0) + 1, tamanho) : null;

  const gravar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!campos.validar({ tamanho: !exemplo && "O tamanho vai de 1 a 12 dígitos." })) return;
    setGravando(true);
    setErro("");
    const payload = {
      prefixo: form.prefixo.trim(),
      contador: Number(form.contador || 0),
      tamanho,
      detalhamento: form.detalhamento.trim() || null,
      padrao: form.padrao,
    };
    try {
      if (regra) await api.put(`/v1/juridico/pastas-automaticas/${regra.id}`, payload);
      else await api.post("/v1/juridico/pastas-automaticas", payload);
      aoGravar(regra ? "Regra alterada." : "Regra cadastrada.");
    } catch (err) {
      setErro(getErrorMessage(err));
    } finally {
      setGravando(false);
    }
  };

  return (
    <Janela aoFechar={aoFechar} className={modalOverlayCls}>
      <div className={`${modalBoxCls} max-w-lg my-auto`}>
        <div className={modalHeaderCls}>
          <h2 className={modalTitleCls}>{regra ? "Alterar regra de pasta" : "Nova regra de pasta"}</h2>
          <button type="button" aria-label="Fechar" onClick={aoFechar} className={iconBtnCls}><X size={18} /></button>
        </div>
        <form onSubmit={gravar} noValidate>
          <div className="p-6 space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label htmlFor="pasta-automatica-prefixo" className={labelCls}>Prefixo</label>
                <input id="pasta-automatica-prefixo" maxLength={10} value={form.prefixo} onChange={(e) => setForm((f) => ({ ...f, prefixo: e.target.value }))} className={inputCls} />
              </div>
              <div>
                <label htmlFor="pasta-automatica-contador" className={labelCls}>Contador</label>
                <input id="pasta-automatica-contador" inputMode="numeric" maxLength={10} value={form.contador} onChange={(e) => setForm((f) => ({ ...f, contador: soDigitos(e.target.value) }))} className={`${inputCls} text-right tabular-nums`} aria-describedby="pasta-automatica-contador-ajuda" />
                <span id="pasta-automatica-contador-ajuda" className="text-2xs text-gray-400">Último número usado</span>
              </div>
              <div>
                <label htmlFor="pasta-automatica-tamanho" className={labelCls}>Tamanho</label>
                <input id="pasta-automatica-tamanho" inputMode="numeric" maxLength={2} value={form.tamanho} onChange={(e) => setForm((f) => ({ ...f, tamanho: soDigitos(e.target.value) }))} {...campos.props("tamanho")} className={campos.cls("tamanho", `${inputCls} text-right tabular-nums`)} />
                <MensagemCampo campos={campos} nome="tamanho" />
              </div>
            </div>
            <div>
              <label htmlFor="pasta-automatica-detalhamento" className={labelCls}>Detalhamento</label>
              <input id="pasta-automatica-detalhamento" maxLength={200} value={form.detalhamento} onChange={(e) => setForm((f) => ({ ...f, detalhamento: e.target.value }))} className={inputCls} />
            </div>
            <label htmlFor="pasta-automatica-padrao" className={checkLabelCls}>
              <input id="pasta-automatica-padrao" type="checkbox" className={checkboxCls} checked={form.padrao} onChange={(e) => setForm((f) => ({ ...f, padrao: e.target.checked }))} />
              Regra padrão (usada no cadastro de processos)
            </label>
            {exemplo && (
              <p className="text-xs text-gray-500 dark:text-gray-400" aria-live="polite">
                A próxima pasta será <strong className="tabular-nums text-gray-700 dark:text-gray-200">{exemplo}</strong>.
              </p>
            )}
            {erro && <p className={formAlertCls} role="alert">{erro}</p>}
          </div>
          <div className={modalFooterCls}>
            <Botao type="button" variante="secundario" onClick={aoFechar}>Cancelar</Botao>
            {(regra ? pode.canEdit : pode.canCreate) && <Botao type="submit" carregando={gravando}>Gravar</Botao>}

          </div>
        </form>
      </div>
    </Janela>
  );
}
