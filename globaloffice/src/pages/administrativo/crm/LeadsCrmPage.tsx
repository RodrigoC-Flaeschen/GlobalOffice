/*
 * LeadsCrmPage — Administrativo > CRM > Leads e CRM (módulo exclusivo).
 * Indicadores do mês e o funil em colunas (estágios). O lead muda de estágio
 * arrastando o cartão ou pelo "Mover para…". Soltar em Contratado converte em
 * cliente; em Perdido, pede o motivo. Rota: /administrativo/crm/leads.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { DndProvider, useDrag, useDrop } from "react-dnd";
import { HTML5Backend } from "react-dnd-html5-backend";
import { ArrowRightLeft, Mail, MessageCircle, Plus, Search, Settings2 } from "lucide-react";
import { checkboxCls, checkLabelCls, labelCls, searchInputCls, selectCls } from "../../../styles/form";
import { api, getErrorMessage } from "../../../services/api";
import { useToast } from "../../../hooks/useToast";
import { useConfirmDialog } from "../../../hooks/useConfirmDialog";
import { usePermission } from "../../../hooks/usePermission";
import { useEstadoNaUrl } from "../../../hooks/useEstadoNaUrl";
import { Toast } from "../../../components/common/Toast";
import { ConfirmDialog } from "../../../components/common/ConfirmDialog";
import { Botao } from "../../../components/ui/Botao";
import { ErroCarregamento } from "../../../components/ui/ErroCarregamento";
import { formatarMoeda } from "../../../utils/formatar";
import { cn } from "../../../utils";
import { LeadJanela } from "./LeadJanela";
import { EnviarJanela, type AlvoEnvio } from "./EnviarJanela";
import { EstagiosJanela } from "./EstagiosJanela";
import {
  corpo,
  situacaoContato,
  type Estagio,
  type Indicadores,
  type LeadDaLista,
  type Usuario,
} from "./comum";

type Situacao = "andamento" | "contratados" | "perdidos" | "todos";

const dataBr = (iso: string) => iso.split("-").reverse().join("/");

function Cartao({ lead, estagios, aoAbrir, aoMover }: {
  lead: LeadDaLista;
  estagios: Estagio[];
  aoAbrir: () => void;
  aoMover: (id: number, estagioId: number) => void;
}) {
  const [{ arrastando }, drag] = useDrag(() => ({
    type: "LEAD",
    item: { id: lead.id },
    collect: (m) => ({ arrastando: m.isDragging() }),
  }));
  const contato = situacaoContato(lead.proximoContato);
  return (
    <div
      ref={drag as unknown as React.Ref<HTMLDivElement>}
      style={{ opacity: arrastando ? 0.5 : 1 }}
      role="button"
      tabIndex={0}
      aria-label={`Abrir lead ${lead.nome}`}
      onClick={aoAbrir}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          aoAbrir();
        }
      }}
      className="bg-white dark:bg-gray-700 rounded-xl p-3 shadow-sm border border-gray-200 dark:border-gray-600 cursor-pointer select-none hover:border-brand-400 focus-visible:outline-2 focus-visible:outline-brand-500 transition"
    >
      <div className="text-sm font-medium text-gray-800 dark:text-white truncate">{lead.nome}</div>
      <div className="text-xs text-gray-500 dark:text-gray-400 truncate">
        {[lead.areaInteresse, lead.origem].filter(Boolean).join(" · ") || "—"}
      </div>
      <div className="mt-1 flex flex-wrap items-center justify-between gap-1 text-xs">
        {lead.valorEstimado !== null && <span className="tabular-nums text-gray-700 dark:text-gray-200">{formatarMoeda(lead.valorEstimado)}</span>}
        {lead.responsavel && <span className="text-gray-400 truncate">{lead.responsavel}</span>}
      </div>
      {lead.motivoPerda && <div className="mt-1 text-2xs text-red-600">Perdido: {lead.motivoPerda}</div>}
      {lead.pessoaId && <div className="mt-1 text-2xs text-green-700 dark:text-green-400">Cliente</div>}
      {lead.proximoContato && !lead.fechamento && (
        <div
          className={cn(
            "mt-1 text-2xs",
            contato === "vencido" ? "text-red-600 font-medium" : contato === "hoje" ? "text-amber-700 font-medium" : "text-gray-500",
          )}
        >
          {contato === "vencido" ? "Contato vencido: " : contato === "hoje" ? "Contato hoje: " : "Próximo contato: "}
          {dataBr(lead.proximoContato)}
          {lead.proximaAcao ? ` · ${lead.proximaAcao}` : ""}
        </div>
      )}
      {/* Alternativa ao arrastar: funciona no celular, no tablet e pelo teclado. */}
      <div className="mt-2 flex justify-end" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
        <label className="relative inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-2xs font-medium text-gray-500 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-600 focus-within:outline-2 focus-within:outline-brand-500">
          <ArrowRightLeft size={11} aria-hidden="true" />
          <span aria-hidden="true">Mover para…</span>
          <select
            aria-label={`Mover ${lead.nome} para`}
            value=""
            onChange={(e) => e.target.value && aoMover(lead.id, Number(e.target.value))}
            className="absolute inset-0 opacity-0 cursor-pointer"
          >
            <option value="" disabled>Mover para…</option>
            {estagios.filter((x) => x.id !== lead.estagioId).map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
          </select>
        </label>
      </div>
    </div>
  );
}

function Coluna({ estagio, leads, estagios, podeEditar, podeCriar, aoSoltar, aoAbrir, aoNovo, aoEnviar }: {
  estagio: Estagio;
  leads: LeadDaLista[];
  estagios: Estagio[];
  podeEditar: boolean;
  podeCriar: boolean;
  aoSoltar: (id: number, estagioId: number) => void;
  aoAbrir: (id: number) => void;
  aoNovo: (estagioId: number) => void;
  aoEnviar: (canal: "whatsapp" | "email") => void;
}) {
  const [{ sobre }, drop] = useDrop(() => ({
    accept: "LEAD",
    drop: (item: { id: number }) => aoSoltar(item.id, estagio.id),
    collect: (m) => ({ sobre: m.isOver() }),
  }), [estagio.id, aoSoltar]);
  const total = leads.reduce((s, l) => s + (l.valorEstimado ?? 0), 0);
  return (
    <div
      ref={drop as unknown as React.Ref<HTMLDivElement>}
      role="region"
      aria-label={`Coluna ${estagio.nome}`}
      className={cn("w-64 shrink-0 bg-gray-100 dark:bg-gray-800 rounded-2xl p-3 transition", sobre && "ring-2 ring-brand-500")}
    >
      <div className="mb-2 border-t-4 rounded-sm pt-2" style={{ borderColor: estagio.cor }}>
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-semibold text-gray-700 dark:text-gray-200 truncate">{estagio.nome}</span>
          <span className="text-xs bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-300 rounded-full px-2 py-0.5">{leads.length}</span>
        </div>
        <div className="mt-1 flex items-center justify-between text-2xs text-gray-500">
          <span className="tabular-nums">{total ? formatarMoeda(total) : ""}</span>
          <span className="flex gap-1">
            {podeEditar && leads.length > 0 && (
              <>
                <button type="button" title="WhatsApp para todos da coluna" aria-label={`WhatsApp para todos de ${estagio.nome}`} onClick={() => aoEnviar("whatsapp")} className="p-1 hover:text-brand-600"><MessageCircle size={13} /></button>
                <button type="button" title="E-mail para todos da coluna" aria-label={`E-mail para todos de ${estagio.nome}`} onClick={() => aoEnviar("email")} className="p-1 hover:text-brand-600"><Mail size={13} /></button>
              </>
            )}
            {podeCriar && !estagio.fechamento && (
              <button type="button" title="Novo lead neste estágio" aria-label={`Novo lead em ${estagio.nome}`} onClick={() => aoNovo(estagio.id)} className="p-1 hover:text-brand-600"><Plus size={13} /></button>
            )}
          </span>
        </div>
      </div>
      <div className="space-y-2 min-h-[80px]">
        {leads.map((l) => <Cartao key={l.id} lead={l} estagios={estagios} aoAbrir={() => aoAbrir(l.id)} aoMover={aoSoltar} />)}
        {leads.length === 0 && (
          <div className="text-center text-2xs text-gray-400 py-6 border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-xl px-2">
            {estagio.fechamento === "contratado" ? "Solte aqui para converter em cliente" : estagio.fechamento === "perdido" ? "Solte aqui para marcar como perdido" : "Solte aqui"}
          </div>
        )}
      </div>
    </div>
  );
}

export default function LeadsCrmPage() {
  const pode = usePermission("crm-leads");
  const { toast, showToast } = useToast();
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();
  const [situacao, setSituacao] = useEstadoNaUrl<Situacao>("situacao", "andamento");
  const [meus, setMeus] = useEstadoNaUrl<boolean>("meus", false);
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");

  const [estagios, setEstagios] = useState<Estagio[]>([]);
  const [leads, setLeads] = useState<LeadDaLista[]>([]);
  const [ind, setInd] = useState<Indicadores | null>(null);
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erroCarga, setErroCarga] = useState(false);
  const [janela, setJanela] = useState<{ leadId: number | null; estagioId?: number; perder?: boolean } | null>(null);
  const [envio, setEnvio] = useState<AlvoEnvio | null>(null);
  const [verEstagios, setVerEstagios] = useState(false);

  useEffect(() => {
    api.get("/v1/users", { params: { limit: 100 } })
      .then((res) => {
        const c = corpo<Usuario[] | { data: Usuario[] }>(res);
        const lista = Array.isArray(c) ? c : c?.data ?? [];
        setUsuarios([...lista].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")));
      })
      .catch(() => setUsuarios([]));
  }, []);

  const carregar = useCallback(async () => {
    setErroCarga(false);
    try {
      const [re, rl, ri] = await Promise.all([
        api.get("/v1/crm/estagios"),
        api.get("/v1/crm/leads", { params: { situacao, meus: meus || undefined, busca: busca.trim() || undefined } }),
        api.get("/v1/crm/indicadores"),
      ]);
      setEstagios(corpo<Estagio[]>(re) ?? []);
      setLeads(corpo<LeadDaLista[]>(rl) ?? []);
      setInd(corpo<Indicadores>(ri));
    } catch {
      setErroCarga(true);
    } finally {
      setCarregando(false);
    }
  }, [situacao, meus, busca]);

  useEffect(() => { void carregar(); }, [carregar]);

  const colunas = useMemo(() => estagios.filter((e) => e.ativo), [estagios]);

  const soltar = useCallback((id: number, estagioId: number) => {
    const lead = leads.find((l) => l.id === id);
    const destino = estagios.find((e) => e.id === estagioId);
    if (!lead || !destino || lead.estagioId === estagioId || !pode.canEdit) return;
    if (destino.fechamento === "perdido") {
      setJanela({ leadId: id, perder: true });
      return;
    }
    if (destino.fechamento === "contratado") {
      askConfirm({
        title: "Converter em cliente",
        message: `Converter "${lead.nome}" em cliente? Se já houver alguém com o mesmo CPF/CNPJ no cadastro de pessoas, o lead é ligado a esse cadastro; senão, um cadastro novo é criado.`,
        confirmLabel: "Converter",
        variant: "primary",
        onConfirm: async () => {
          try {
            await api.post(`/v1/crm/leads/${id}/converter`);
            showToast("success", "Lead convertido em cliente.");
            void carregar();
          } catch (err) {
            showToast("error", getErrorMessage(err));
          } finally {
            closeDialog();
          }
        },
      });
      return;
    }
    // Move na tela na hora; se a API recusar, recarrega.
    setLeads((ls) => ls.map((l) => (l.id === id ? { ...l, estagioId } : l)));
    api.put(`/v1/crm/leads/${id}/estagio`, { estagioId })
      .then(() => void carregar())
      .catch((err) => {
        showToast("error", getErrorMessage(err));
        void carregar();
      });
  }, [leads, estagios, pode.canEdit, askConfirm, closeDialog, showToast, carregar]);

  const confirmar = (titulo: string, mensagem: string, rotulo: string, acao: () => Promise<void>) =>
    askConfirm({
      title: titulo,
      message: mensagem,
      confirmLabel: rotulo,
      variant: rotulo === "Excluir" ? "danger" : "primary",
      onConfirm: async () => {
        await acao();
        closeDialog();
      },
    });

  const cartoes: { rotulo: string; valor: string; tom?: string }[] = ind
    ? [
        { rotulo: "Em andamento", valor: String(ind.emAndamento) },
        { rotulo: "Novos no mês", valor: String(ind.novosNoMes) },
        { rotulo: "Contratados no mês", valor: String(ind.contratadosNoMes), tom: "text-green-700 dark:text-green-400" },
        { rotulo: "Perdidos no mês", valor: String(ind.perdidosNoMes), tom: "text-red-600" },
        { rotulo: "Conversão no mês", valor: `${ind.conversao.toLocaleString("pt-BR")}%` },
        { rotulo: "Contatos vencidos", valor: String(ind.contatosVencidos), tom: ind.contatosVencidos ? "text-red-600" : undefined },
        { rotulo: "Contatos para hoje", valor: String(ind.contatosHoje), tom: ind.contatosHoje ? "text-amber-700" : undefined },
      ]
    : [];

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <ConfirmDialog open={dialog.open} title={dialog.title} message={dialog.message} confirmLabel={dialog.confirmLabel} variant={dialog.variant} onConfirm={dialog.onConfirm} onCancel={closeDialog} />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-gray-800 dark:text-white">Leads e CRM</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            Potenciais clientes, do primeiro contato até o contrato.
          </p>
        </div>
        <div className="flex gap-2">
          {pode.canEdit && <Botao variante="secundario" icone={<Settings2 size={16} />} onClick={() => setVerEstagios(true)}>Estágios</Botao>}
          {pode.canCreate && <Botao icone={<Plus size={16} />} onClick={() => setJanela({ leadId: null })}>Novo lead</Botao>}
        </div>
      </div>

      <section aria-label="Indicadores do mês" className="grid gap-3 grid-cols-2 md:grid-cols-4 xl:grid-cols-7">
        {cartoes.map((c) => (
          <div key={c.rotulo} className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 px-4 py-3 shadow-sm">
            <p className="text-xs text-gray-500 dark:text-gray-400">{c.rotulo}</p>
            <p className={cn("mt-0.5 text-lg font-semibold tabular-nums text-gray-800 dark:text-white", c.tom)}>{c.valor}</p>
          </div>
        ))}
      </section>

      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4">
        <div className="flex flex-wrap items-end gap-4">
          <div className="w-52">
            <label htmlFor="crm-situacao" className={`${labelCls} block mb-1`}>Situação</label>
            <select id="crm-situacao" value={situacao} onChange={(e) => setSituacao(e.target.value as Situacao)} className={selectCls}>
              <option value="andamento">Em andamento</option>
              <option value="contratados">Contratados</option>
              <option value="perdidos">Perdidos</option>
              <option value="todos">Todos</option>
            </select>
          </div>
          <label className={cn(checkLabelCls, "pb-2")}>
            <input type="checkbox" checked={meus} onChange={(e) => setMeus(e.target.checked)} className={checkboxCls} />
            Só os meus
          </label>
          <div className="relative w-72">
            <label htmlFor="crm-busca" className="sr-only">Buscar lead</label>
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden="true" />
            <input id="crm-busca" type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Nome, celular, e-mail ou CPF/CNPJ" className={searchInputCls} />
          </div>
        </div>
      </div>

      {erroCarga ? (
        <ErroCarregamento oQue="o funil" aoTentarDeNovo={carregar} />
      ) : carregando ? (
        <p className="text-sm text-gray-500" role="status">Carregando o funil…</p>
      ) : (
        <DndProvider backend={HTML5Backend}>
          <div className="flex gap-3 overflow-x-auto pb-3">
            {colunas.map((e) => (
              <Coluna
                key={e.id}
                estagio={e}
                estagios={colunas}
                leads={leads.filter((l) => l.estagioId === e.id)}
                podeEditar={pode.canEdit}
                podeCriar={pode.canCreate}
                aoSoltar={soltar}
                aoAbrir={(id) => setJanela({ leadId: id })}
                aoNovo={(estagioId) => setJanela({ leadId: null, estagioId })}
                aoEnviar={(canal) => setEnvio({ canal, estagio: { id: e.id, nome: e.nome, leads: leads.filter((l) => l.estagioId === e.id).length } })}
              />
            ))}
          </div>
        </DndProvider>
      )}

      {janela && (
        <LeadJanela
          key={janela.leadId ?? "novo"}
          leadId={janela.leadId}
          estagioInicial={janela.estagioId}
          iniciarPerda={janela.perder}
          estagios={estagios}
          usuarios={usuarios}
          podeEditar={pode.canEdit}
          podeExcluir={pode.canDelete}
          aoFechar={() => setJanela(null)}
          aoMudar={() => void carregar()}
          aoAvisar={showToast}
          aoEnviar={(lead, canal) => setEnvio({ canal, lead })}
          aoConfirmar={confirmar}
        />
      )}
      {envio && <EnviarJanela alvo={envio} aoFechar={() => setEnvio(null)} aoEnviado={() => void carregar()} />}
      {verEstagios && (
        <EstagiosJanela estagios={estagios} podeExcluir={pode.canDelete} aoFechar={() => setVerEstagios(false)} aoMudar={() => void carregar()} aoAvisar={showToast} />
      )}
    </div>
  );
}
