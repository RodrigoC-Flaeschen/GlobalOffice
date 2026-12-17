/*
 * Nomes Credenciados: advogados do escritório cujas publicações os robôs capturam.
 * Cada um pode ter um e-mail alternativo, ser titular e ter palavras-chave que mandam
 * (envio) ou seguram (bloqueio) o aviso da publicação.
 */
import { useCallback, useEffect, useState } from "react";
import { Pencil, Plus, Search, Trash2, UserCheck, X } from "lucide-react";
import {
  checkboxCls, checkLabelCls, formAlertCls, iconBtnCls, inputCls, labelCls, searchInputCls, textareaCls,
  modalBoxCls, modalFooterCls, modalHeaderCls, modalOverlayCls, modalTitleCls,
  thCls, tdCls, thIdCls, tdIdCls, thAcoesCls, tdAcoesCls, trRowCls, tableCardCls,
} from "../../../styles/form";
import { api, getErrorMessage } from "../../../services/api";
import { useToast } from "../../../hooks/useToast";
import { useConfirmDialog } from "../../../hooks/useConfirmDialog";
import { useOrdenacao } from "../../../hooks/useOrdenacao";
import { Toast } from "../../../components/common/Toast";
import { ConfirmDialog } from "../../../components/common/ConfirmDialog";
import { IdBadge } from "../../../components/common/IdBadge";
import { Botao } from "../../../components/ui/Botao";
import { Janela } from "../../../components/ui/Janela";
import { EsqueletoTabela } from "../../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../../components/ui/ErroCarregamento";
import { ListaVazia } from "../../../components/ui/ListaVazia";
import { ThOrdenavel } from "../../../components/ui/ThOrdenavel";
import { CampoBusca, type OpcaoBusca } from "../../../components/juridico/CampoBusca";
import { buscarAdvogados, dados } from "../processos/processos";
import { usePermission } from "../../../hooks/usePermission";

export interface Credenciado {
  id: number;
  advogadoId: number;
  nome: string;
  oab: string | null;
  email: string | null;
  emailAlternativo: string | null;
  titular: boolean;
  chavesEnvio: string[];
  chavesBloqueio: string[];
}

/** Uma palavra-chave por linha. */
const paraLinhas = (l: string[]) => l.join("\n");
const deLinhas = (t: string) => t.split("\n").map((x) => x.trim()).filter(Boolean);

function JanelaCredenciado({ credenciado, aoFechar, aoGravar }: { credenciado: Credenciado | null; aoFechar: () => void; aoGravar: (msg: string) => void }) {
  const pode = usePermission("diarios-nomes");
  const [advogado, setAdvogado] = useState<OpcaoBusca | null>(credenciado ? { id: credenciado.advogadoId, texto: credenciado.nome } : null);
  const [emailAlternativo, setEmailAlternativo] = useState(credenciado?.emailAlternativo ?? "");
  const [titular, setTitular] = useState(credenciado?.titular ?? false);
  const [envio, setEnvio] = useState(paraLinhas(credenciado?.chavesEnvio ?? []));
  const [bloqueio, setBloqueio] = useState(paraLinhas(credenciado?.chavesBloqueio ?? []));
  const [gravando, setGravando] = useState(false);
  const [erro, setErro] = useState("");

  const gravar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!advogado) { setErro("Escolha o advogado."); return; }
    setGravando(true);
    setErro("");
    const corpo = {
      advogadoId: Number(advogado.id),
      emailAlternativo: emailAlternativo.trim() || null,
      titular,
      chavesEnvio: deLinhas(envio),
      chavesBloqueio: deLinhas(bloqueio),
    };
    try {
      if (credenciado) await api.put(`/v1/juridico/diarios/credenciados/${credenciado.id}`, corpo);
      else await api.post("/v1/juridico/diarios/credenciados", corpo);
      aoGravar(credenciado ? "Credenciado alterado." : "Advogado credenciado.");
    } catch (err) {
      setErro(getErrorMessage(err));
    } finally {
      setGravando(false);
    }
  };

  return (
    <Janela aoFechar={aoFechar} className={modalOverlayCls}>
      <div className={`${modalBoxCls} my-auto max-w-xl`}>
        <div className={modalHeaderCls}>
          <h2 className={modalTitleCls}>{credenciado ? "Alterar nome credenciado" : "Novo nome credenciado"}</h2>
          <button type="button" aria-label="Fechar" onClick={aoFechar} className={iconBtnCls}><X size={18} /></button>
        </div>
        <form onSubmit={gravar} noValidate>
          <div className="p-6 space-y-3">
            <CampoBusca id="credenciado-advogado" rotulo="Advogado" valor={advogado} aoEscolher={setAdvogado} buscar={buscarAdvogados} minimo={0} />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <div className="sm:col-span-2">
                <label htmlFor="credenciado-email" className={labelCls}>E-mail alternativo</label>
                <input id="credenciado-email" type="email" maxLength={200} value={emailAlternativo} onChange={(e) => setEmailAlternativo(e.target.value)} className={inputCls} />
              </div>
              <label htmlFor="credenciado-titular" className={`${checkLabelCls} pb-2`}>
                <input id="credenciado-titular" type="checkbox" className={checkboxCls} checked={titular} onChange={(e) => setTitular(e.target.checked)} />
                Titular
              </label>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="credenciado-envio" className={labelCls}>Palavras-chave de envio</label>
                <textarea id="credenciado-envio" rows={4} value={envio} onChange={(e) => setEnvio(e.target.value)} className={textareaCls} placeholder="Uma por linha" />
              </div>
              <div>
                <label htmlFor="credenciado-bloqueio" className={labelCls}>Palavras-chave de bloqueio</label>
                <textarea id="credenciado-bloqueio" rows={4} value={bloqueio} onChange={(e) => setBloqueio(e.target.value)} className={textareaCls} placeholder="Uma por linha" />
              </div>
            </div>
            {erro && <p className={formAlertCls} role="alert">{erro}</p>}
          </div>
          <div className={modalFooterCls}>
            <Botao type="button" variante="secundario" onClick={aoFechar}>Cancelar</Botao>
            {(credenciado ? pode.canEdit : pode.canCreate) && <Botao type="submit" carregando={gravando}>Gravar</Botao>}

          </div>
        </form>
      </div>
    </Janela>
  );
}

export default function CredenciadosPage() {
  const [itens, setItens] = useState<Credenciado[] | null>(null);
  const [erroCarga, setErroCarga] = useState(false);
  const [busca, setBusca] = useState("");
  const [janela, setJanela] = useState<{ credenciado: Credenciado | null } | null>(null);
  const { toast, showToast } = useToast();
  const pode = usePermission("diarios-nomes");
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();

  const carregar = useCallback(async () => {
    setErroCarga(false);
    try {
      setItens(dados<Credenciado[]>(await api.get("/v1/juridico/diarios/credenciados")));
    } catch {
      setErroCarga(true);
    }
  }, []);
  useEffect(() => { carregar(); }, [carregar]);

  const excluir = (c: Credenciado) => askConfirm({
    title: "Excluir nome credenciado", message: `Tirar ${c.nome} dos nomes credenciados?`, confirmLabel: "Excluir", variant: "danger",
    onConfirm: async () => {
      try {
        await api.delete(`/v1/juridico/diarios/credenciados/${c.id}`);
        showToast("success", "Credenciado excluído.");
        carregar();
      } catch (err) {
        showToast("error", getErrorMessage(err));
      } finally {
        closeDialog();
      }
    },
  });

  const termo = busca.trim().toLowerCase();
  const filtrados = (itens ?? []).filter((c) => !termo || [c.nome, c.oab, c.email, c.emailAlternativo].some((v) => (v ?? "").toLowerCase().includes(termo)));
  const ordem = useOrdenacao(filtrados);

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <ConfirmDialog open={dialog.open} title={dialog.title} message={dialog.message} confirmLabel={dialog.confirmLabel} variant={dialog.variant} onConfirm={dialog.onConfirm} onCancel={closeDialog} />
      {janela && <JanelaCredenciado credenciado={janela.credenciado} aoFechar={() => setJanela(null)} aoGravar={(m) => { setJanela(null); showToast("success", m); carregar(); }} />}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">Nomes Credenciados</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">Advogados cujas publicações são capturadas nos Diários.</p>
        </div>
        {pode.canCreate && <Botao icone={<Plus size={16} />} onClick={() => setJanela({ credenciado: null })}>Novo</Botao>}
      </div>

      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input type="text" aria-label="Pesquisar credenciados" placeholder="Pesquisar por nome, OAB ou e-mail..." value={busca} onChange={(e) => setBusca(e.target.value)} className={searchInputCls} />
        {busca && <button aria-label="Limpar" onClick={() => setBusca("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"><X size={13} /></button>}
      </div>

      <div className={tableCardCls}>
        {!itens && !erroCarga ? (
          <EsqueletoTabela colunas={6} />
        ) : erroCarga ? (
          <ErroCarregamento oQue="os nomes credenciados" aoTentarDeNovo={carregar} />
        ) : filtrados.length === 0 ? (
          termo ? <ListaVazia filtro={{ termo: busca, aoLimpar: () => setBusca("") }} /> : (
            <ListaVazia icone={<UserCheck size={36} strokeWidth={1.5} />} titulo="Nenhum advogado credenciado" acao={pode.canCreate ? { rotulo: "Credenciar advogado", aoClicar: () => setJanela({ credenciado: null }) } : undefined} />
          )
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  <ThOrdenavel ordem={ordem} campo="nome" className={thCls}>Advogado</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="oab" className={thCls}>OAB</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="email" className={thCls}>E-mail</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="titular" className={thCls}>Titular</ThOrdenavel>
                  <th className={thCls}>Palavras-chave</th>
                  <ThOrdenavel ordem={ordem} campo="id" className={thIdCls}>Id</ThOrdenavel>
                  <th className={thAcoesCls}>Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {ordem.itens.map((c) => (
                  <tr key={c.id} className={trRowCls}>
                    <td className={`${tdCls} font-medium text-gray-800 dark:text-white`}>{c.nome}</td>
                    <td className={`${tdCls} whitespace-nowrap`}>{c.oab ?? "—"}</td>
                    <td className={tdCls}>
                      <div>{c.email ?? "—"}</div>
                      {c.emailAlternativo && <div className="text-xs text-gray-500 dark:text-gray-400">{c.emailAlternativo}</div>}
                    </td>
                    <td className={tdCls}>{c.titular ? "Sim" : "Não"}</td>
                    <td className={`${tdCls} text-xs`}>
                      {c.chavesEnvio.length > 0 && <div>Envio: {c.chavesEnvio.join(", ")}</div>}
                      {c.chavesBloqueio.length > 0 && <div className="text-gray-500 dark:text-gray-400">Bloqueio: {c.chavesBloqueio.join(", ")}</div>}
                      {!c.chavesEnvio.length && !c.chavesBloqueio.length && "—"}
                    </td>
                    <td className={tdIdCls}><IdBadge id={c.id} /></td>
                    <td className={tdAcoesCls}>
                      <div className="flex items-center justify-center gap-1">
                        <button onClick={() => setJanela({ credenciado: c })} className={iconBtnCls} title="Editar" aria-label={`Editar credenciado ${c.nome}`}><Pencil size={15} /></button>
                        {pode.canDelete && <button onClick={() => excluir(c)} className={iconBtnCls} title="Excluir" aria-label={`Excluir credenciado ${c.nome}`}><Trash2 size={15} /></button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
