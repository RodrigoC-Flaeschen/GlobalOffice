/*
 * ConfigBoletosPage — CRUD de configurações de emissão de boletos (banco/cedente/API).
 * Rota: /financeiro/config/boletos
 * Colunas: Modelo | Nº Banco | Banco | Agência | Cód. Cedente | Convênio | Carteira | Cedente | Id | Ações
 */
import { useState, useEffect, useMemo, useCallback } from "react";
import { Plus, Pencil, Trash2, Loader2, Search, X, Landmark } from "lucide-react";
import {
  inputCls, labelCls, selectCls, textareaCls, btnPrimaryCls, btnSecondaryCls, iconBtnCls,
  modalOverlayCls, modalBoxCls, modalHeaderCls, modalTitleCls, modalFooterCls,
  thCls, tdCls, trRowCls, tableCardCls, thIdCls, tdIdCls, thAcoesCls, tdAcoesCls,
  searchInputCls, radioCls, checkLabelCls,
} from "../../../styles/form";
import { api } from "../../../services/api";
import { useToast } from "../../../hooks/useToast";
import { usePagination } from "../../../hooks/usePagination";
import { useConfirmDialog } from "../../../hooks/useConfirmDialog";
import { Toast } from "../../../components/common/Toast";
import { ConfirmDialog } from "../../../components/common/ConfirmDialog";
import { Pagination } from "../../../components/common/Pagination";
import { IdBadge } from "../../../components/common/IdBadge";
import { Janela } from "../../../components/ui/Janela";
import { EsqueletoTabela } from "../../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../../components/ui/ErroCarregamento";
import { ListaVazia } from "../../../components/ui/ListaVazia";
import { useOrdenacao } from "../../../hooks/useOrdenacao";
import { ThOrdenavel } from "../../../components/ui/ThOrdenavel";
import { useEstadoNaUrl } from "../../../hooks/useEstadoNaUrl";
import { usePermission } from "../../../hooks/usePermission";

interface ConfigBoleto {
  id: number;
  modelo: string | null;
  numeroBanco: string | null;
  banco: string | null;
  convenio: string | null;
  agencia: string | null;
  codCedente: string | null;
  cedente: string | null;
  carteira: string | null;
  variacao: string | null;
  especieDoc: string | null;
  localPagamento: string | null;
  aceite: string | null;
  numeroContrato: string | null;
  instrucoesGerais: string | null;
  tipoMulta: string | null;
  valorMulta: number | null;
  prazoMultaDias: number | null;
  tipoJuros: string | null;
  valorJuros: number | null;
  prazoJurosDias: number | null;
  usaApi: boolean;
  clientId: string | null;
  opcaoPix: string | null;
  clientSecret: string | null;
  keyUser: string | null;
  textoAlternativoEmail: string | null;
}

const ESPECIE_DOC_OPCOES = [
  { value: "CH", label: "CH - Cheque" },
  { value: "DM", label: "DM - Duplicata Mercantil" },
  { value: "DMI", label: "DMI - Duplicata Mercantil Indicação" },
  { value: "DS", label: "DS - Duplicata de Serviço" },
  { value: "DSI", label: "DSI - Duplicata Serviço Indicação" },
  { value: "DR", label: "DR - Duplicata Rural" },
  { value: "LC", label: "LC - Letra de Câmbio" },
  { value: "NCC", label: "NCC - Nota de Crédito Comercial" },
  { value: "NCE", label: "NCE - Nota de Crédito Exportação" },
  { value: "NCI", label: "NCI - Nota de Crédito Industrial" },
  { value: "NCR", label: "NCR - Nota de Crédito Rural" },
  { value: "NP", label: "NP - Nota Promissória" },
  { value: "NPR", label: "NPR - Nota Promissória Rural" },
  { value: "TM", label: "TM - Triplicata Mercantil" },
  { value: "TS", label: "TS - Triplicata de Serviço" },
  { value: "NS", label: "NS - Nota de Seguro" },
  { value: "RC", label: "RC - Recibo" },
  { value: "FAT", label: "FAT - Fatura" },
  { value: "ND", label: "ND - Nota de Débito" },
  { value: "AP", label: "AP - Apólice de Seguro" },
  { value: "ME", label: "ME - Mensalidade Escolar" },
  { value: "PC", label: "PC - Pagamento de Consórcio" },
  { value: "NF", label: "NF - Nota Fiscal" },
  { value: "DD", label: "DD - Documento de Dívida" },
  { value: "CC", label: "CC - Cartão de Crédito" },
  { value: "BDP", label: "BDP - Boleto Proposta" },
  { value: "OU", label: "OU - Outros" },
];

const ACEITE_OPCOES = [
  { value: "S", label: "Sim" },
  { value: "N", label: "Não" },
];

const TIPO_MULTA_OPCOES = [
  { value: "percentual", label: "Percentual" },
  { value: "valor_fixo", label: "Valor Fixo" },
  { value: "isento", label: "Isento" },
];

const TIPO_JUROS_OPCOES = [
  { value: "valor_por_dia", label: "Valor por dia" },
  { value: "taxa_mensal", label: "Taxa Mensal" },
  { value: "isento", label: "Isento" },
];

const OPCAO_PIX_OPCOES = [
  { value: "padrao", label: "Padrão" },
  { value: "com_qrcode", label: "Com QR-Code Pix" },
  { value: "sem_qrcode", label: "Sem QR-Code Pix" },
];

const empty = () => ({
  modelo: "",
  numeroBanco: "",
  banco: "",
  convenio: "",
  agencia: "",
  codCedente: "",
  cedente: "",
  carteira: "",
  variacao: "",
  especieDoc: "",
  localPagamento: "",
  aceite: "",
  numeroContrato: "",
  instrucoesGerais: "",
  tipoMulta: "",
  valorMulta: "0,00",
  prazoMultaDias: "0",
  tipoJuros: "",
  valorJuros: "0,00",
  prazoJurosDias: "0",
  usaApi: false,
  clientId: "",
  opcaoPix: "",
  clientSecret: "",
  keyUser: "",
  textoAlternativoEmail: "",
});

const toDecimal = (v: string) => {
  const n = parseFloat(v.replace(/\./g, "").replace(",", "."));
  return isNaN(n) ? 0 : n;
};

export default function ConfigBoletosPage() {
  const pode = usePermission("config-boletos");
  const [items, setItems] = useState<ConfigBoleto[]>([]);
  const [loading, setLoading] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ConfigBoleto | null>(null);
  const [form, setForm] = useState(empty());
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [busca, setBusca] = useEstadoNaUrl<string>("busca", "");
  const { toast, showToast } = useToast();
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();

  const load = useCallback(async () => {
    setLoading(true);
    setErroCarga(false);
    try {
      const res = await api.get("/v1/financeiro/config/boletos");
      setItems(Array.isArray(res.data) ? res.data : res.data.data ?? []);
    } catch {
      setItems([]);
      setErroCarga(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => {
    if (!busca.trim()) return items;
    const q = busca.toLowerCase();
    return items.filter(i =>
      (i.banco ?? "").toLowerCase().includes(q) ||
      (i.numeroBanco ?? "").toLowerCase().includes(q) ||
      (i.cedente ?? "").toLowerCase().includes(q) ||
      (i.modelo ?? "").toLowerCase().includes(q) ||
      (i.convenio ?? "").toLowerCase().includes(q) ||
      String(i.id).includes(q)
    );
  }, [items, busca]);

  const ordem = useOrdenacao(filtered);
  const { page, setPage, totalPages, paginatedItems, total, pageSize } = usePagination(ordem.itens, undefined, { naUrl: true });

  const openNew = () => { setEditing(null); setForm(empty()); setFormError(""); setModalOpen(true); };
  const openEdit = (item: ConfigBoleto) => {
    setEditing(item);
    setForm({
      modelo: item.modelo ?? "",
      numeroBanco: item.numeroBanco ?? "",
      banco: item.banco ?? "",
      convenio: item.convenio ?? "",
      agencia: item.agencia ?? "",
      codCedente: item.codCedente ?? "",
      cedente: item.cedente ?? "",
      carteira: item.carteira ?? "",
      variacao: item.variacao ?? "",
      especieDoc: item.especieDoc ?? "",
      localPagamento: item.localPagamento ?? "",
      aceite: item.aceite ?? "",
      numeroContrato: item.numeroContrato ?? "",
      instrucoesGerais: item.instrucoesGerais ?? "",
      tipoMulta: item.tipoMulta ?? "",
      valorMulta: Number(item.valorMulta ?? 0).toFixed(2).replace(".", ","),
      prazoMultaDias: String(item.prazoMultaDias ?? 0),
      tipoJuros: item.tipoJuros ?? "",
      valorJuros: Number(item.valorJuros ?? 0).toFixed(2).replace(".", ","),
      prazoJurosDias: String(item.prazoJurosDias ?? 0),
      usaApi: !!item.usaApi,
      clientId: item.clientId ?? "",
      opcaoPix: item.opcaoPix ?? "",
      clientSecret: item.clientSecret ?? "",
      keyUser: item.keyUser ?? "",
      textoAlternativoEmail: item.textoAlternativoEmail ?? "",
    });
    setFormError(""); setModalOpen(true);
  };
  const closeModal = () => setModalOpen(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true); setFormError("");
    try {
      const payload = {
        modelo: form.modelo.trim() || null,
        numeroBanco: form.numeroBanco.trim() || null,
        banco: form.banco.trim() || null,
        convenio: form.convenio.trim() || null,
        agencia: form.agencia.trim() || null,
        codCedente: form.codCedente.trim() || null,
        cedente: form.cedente.trim() || null,
        carteira: form.carteira.trim() || null,
        variacao: form.variacao.trim() || null,
        especieDoc: form.especieDoc || null,
        localPagamento: form.localPagamento.trim() || null,
        aceite: form.aceite || null,
        numeroContrato: form.numeroContrato.trim() || null,
        instrucoesGerais: form.instrucoesGerais.trim() || null,
        tipoMulta: form.tipoMulta || null,
        valorMulta: toDecimal(form.valorMulta),
        prazoMultaDias: Number(form.prazoMultaDias) || 0,
        tipoJuros: form.tipoJuros || null,
        valorJuros: toDecimal(form.valorJuros),
        prazoJurosDias: Number(form.prazoJurosDias) || 0,
        usaApi: form.usaApi,
        clientId: form.usaApi ? (form.clientId.trim() || null) : null,
        opcaoPix: form.opcaoPix || null,
        clientSecret: form.usaApi ? (form.clientSecret.trim() || null) : null,
        keyUser: form.usaApi ? (form.keyUser.trim() || null) : null,
        textoAlternativoEmail: form.textoAlternativoEmail.trim() || null,
      };
      if (editing) {
        await api.put(`/v1/financeiro/config/boletos/${editing.id}`, payload);
        showToast("success", "Configuração atualizada com sucesso!");
      } else {
        await api.post("/v1/financeiro/config/boletos", payload);
        showToast("success", "Configuração cadastrada com sucesso!");
      }
      closeModal(); load();
    } catch (err: any) {
      const msg = err?.response?.data?.message ?? "Erro ao salvar.";
      setFormError(Array.isArray(msg) ? msg.join(", ") : msg);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (item: ConfigBoleto) => {
    askConfirm({
      message: `Excluir a configuração do banco "${item.numeroBanco}${item.banco ? " — " + item.banco : ""}"?`,
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.delete(`/v1/financeiro/config/boletos/${item.id}`);
            showToast("success", "Configuração excluída com sucesso!");
            load();
          } catch {
            showToast("error", "Erro ao excluir. Tente novamente.");
          }
        } finally {
          closeDialog();
        }
      },
    });
  };

  const f = (field: keyof ReturnType<typeof empty>) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm(prev => ({ ...prev, [field]: e.target.value }));

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <ConfirmDialog open={dialog.open} title={dialog.title} message={dialog.message} confirmLabel={dialog.confirmLabel} variant={dialog.variant} onConfirm={dialog.onConfirm} onCancel={closeDialog} />

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">Configuração de Boletos</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{items.length} {items.length === 1 ? "configuração" : "configurações"}</p>
        </div>
        {pode.canCreate && <button onClick={openNew} className={btnPrimaryCls}><Plus size={16} /> Nova Configuração</button>}
      </div>

      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input type="text" placeholder="Pesquisar por modelo, banco, convênio ou cedente..." value={busca} onChange={e => setBusca(e.target.value)} className={searchInputCls} />
        {busca && <button aria-label="Limpar" onClick={() => setBusca("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"><X size={13} /></button>}
      </div>

      <div className={tableCardCls}>
        {loading ? (
          <EsqueletoTabela colunas={8} />
        ) : erroCarga ? (
          <ErroCarregamento aoTentarDeNovo={() => load()} />
        ) : items.length === 0 ? (
          <ListaVazia icone={<Landmark size={36} strokeWidth={1.5} />} titulo="Nenhuma configuração cadastrada" acao={pode.canCreate ? { rotulo: "Cadastrar configuração", aoClicar: openNew } : undefined} />
        ) : filtered.length === 0 ? (
          <ListaVazia icone={<Search size={36} strokeWidth={1.5} />} titulo={`Nenhum resultado para "${busca}"`} descricao="Confira a grafia ou tente outro termo." acao={pode.canCreate ? { rotulo: "Limpar busca", aoClicar: () => setBusca("") } : undefined} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  <ThOrdenavel ordem={ordem} campo="modelo" className={thCls}>Modelo</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="numeroBanco" className={thCls}>Nº Banco</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="banco" className={thCls}>Banco</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="agencia" className={thCls}>Agência</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="codCedente" className={thCls}>Cód. Cedente</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="convenio" className={thCls}>Convênio</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="carteira" className={thCls}>Carteira</ThOrdenavel>
                  <ThOrdenavel ordem={ordem} campo="cedente" className={thCls}>Cedente</ThOrdenavel>
                  <th className={thIdCls}>ID</th>
                  <th className={thAcoesCls}>Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {paginatedItems.map(item => (
                  <tr key={item.id} className={trRowCls}>
                    <td className={`${tdCls} font-medium text-gray-800 dark:text-white`}>{item.modelo ?? "—"}</td>
                    <td className={tdCls}>{item.numeroBanco ?? "—"}</td>
                    <td className={tdCls}>{item.banco ?? "—"}</td>
                    <td className={tdCls}>{item.agencia ?? "—"}</td>
                    <td className={tdCls}>{item.codCedente ?? "—"}</td>
                    <td className={tdCls}>{item.convenio ?? "—"}</td>
                    <td className={tdCls}>{item.carteira ?? "—"}</td>
                    <td className={tdCls}>{item.cedente ?? "—"}</td>
                    <td className={tdIdCls}><IdBadge id={item.id} /></td>
                    <td className={tdAcoesCls}>
                      <div className="flex items-center justify-center gap-1">
                        <button onClick={() => openEdit(item)} className={iconBtnCls} title="Editar"><Pencil size={15} /></button>
                        {pode.canDelete && <button onClick={() => handleDelete(item)} className={iconBtnCls} title="Excluir"><Trash2 size={15} /></button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination page={page} totalPages={totalPages} total={total} pageSize={pageSize} onPageChange={setPage} />
          </div>
        )}
      </div>

      {modalOpen && (
        <Janela aoFechar={closeModal} className={modalOverlayCls}>
          <div className={modalBoxCls} style={{ width: "min(96vw, 1020px)", maxWidth: "min(96vw, 1020px)" }}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>{editing ? "Editar Configuração de Boleto" : "Nova Configuração de Boleto"}</h2>
              <button aria-label="Fechar" onClick={closeModal} className={iconBtnCls}><X size={18} /></button>
            </div>
            <form onSubmit={handleSave}>
              <div className="p-6 space-y-3 max-h-[70vh] overflow-y-auto">
                {/* Linha 1: Modelo | Nº Banco | Banco | Convênio */}
                <div className="flex gap-3">
                  <div className="w-28">
                    <label htmlFor="config-boletos-modelo" className={labelCls}>Modelo</label>
                    <input id="config-boletos-modelo" value={form.modelo} onChange={f("modelo")} className={inputCls} />
                  </div>
                  <div className="w-16">
                    <label htmlFor="config-boletos-n" className={labelCls}>Nº</label>
                    <input id="config-boletos-n" value={form.numeroBanco} onChange={f("numeroBanco")} placeholder="Ex: 001" className={inputCls} />
                  </div>
                  <div className="flex-1">
                    <label htmlFor="config-boletos-banco" className={labelCls}>Banco</label>
                    <input id="config-boletos-banco" value={form.banco} onChange={f("banco")} placeholder="Ex: Banco do Brasil" className={inputCls} />
                  </div>
                  <div className="w-32">
                    <label htmlFor="config-boletos-convenio" className={labelCls}>Convênio</label>
                    <input id="config-boletos-convenio" value={form.convenio} onChange={f("convenio")} className={inputCls} />
                  </div>
                </div>

                {/* Linha 2: Agência | Cód.Cedente | Cedente | Carteira/Variação */}
                <div className="flex gap-3">
                  <div className="w-28">
                    <label htmlFor="config-boletos-agencia" className={labelCls}>Agência</label>
                    <input id="config-boletos-agencia" value={form.agencia} onChange={f("agencia")} className={inputCls} />
                  </div>
                  <div className="w-32">
                    <label htmlFor="config-boletos-cod-cedente" className={labelCls}>Cód.Cedente</label>
                    <input id="config-boletos-cod-cedente" value={form.codCedente} onChange={f("codCedente")} className={inputCls} />
                  </div>
                  <div className="flex-1">
                    <label htmlFor="config-boletos-cedente" className={labelCls}>Cedente</label>
                    <input id="config-boletos-cedente" value={form.cedente} onChange={f("cedente")} className={inputCls} />
                  </div>
                  <div className="w-20">
                    <label htmlFor="config-boletos-carteira" className={labelCls}>Carteira</label>
                    <input id="config-boletos-carteira" value={form.carteira} onChange={f("carteira")} className={inputCls} />
                  </div>
                  <div className="w-20">
                    <label htmlFor="config-boletos-variacao" className={labelCls}>Variação</label>
                    <input id="config-boletos-variacao" value={form.variacao} onChange={f("variacao")} className={inputCls} />
                  </div>
                </div>

                {/* Linha 3: Espécie Doc. | Local de Pagamento | Aceite | Nº Contrato */}
                <div className="flex gap-3">
                  <div className="w-48">
                    <label htmlFor="config-boletos-especie-doc" className={labelCls}>Espécie Doc.</label>
                    <select id="config-boletos-especie-doc" value={form.especieDoc} onChange={f("especieDoc")} className={selectCls}>
                      <option value="">— Selecione —</option>
                      {ESPECIE_DOC_OPCOES.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  </div>
                  <div className="flex-1">
                    <label htmlFor="config-boletos-local-de-pagamento" className={labelCls}>Local de Pagamento</label>
                    <input id="config-boletos-local-de-pagamento" value={form.localPagamento} onChange={f("localPagamento")} placeholder="Ex: Pagável em qualquer banco até o vencimento" className={inputCls} />
                  </div>
                  <div className="w-40">
                    <label htmlFor="config-boletos-aceite" className={labelCls}>Aceite</label>
                    <select id="config-boletos-aceite" value={form.aceite} onChange={f("aceite")} className={selectCls}>
                      <option value="">— Selecione —</option>
                      {ACEITE_OPCOES.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  </div>
                  <div className="w-40">
                    <label htmlFor="config-boletos-n-contrato" className={labelCls}>Nº Contrato</label>
                    <input id="config-boletos-n-contrato" value={form.numeroContrato} onChange={f("numeroContrato")} className={inputCls} />
                  </div>
                </div>

                {/* Linha 4: Instruções Gerais */}
                <div>
                  <label htmlFor="config-boletos-instrucoes-gerais" className={labelCls}>Instruções Gerais</label>
                  <textarea id="config-boletos-instrucoes-gerais" value={form.instrucoesGerais} onChange={f("instrucoesGerais")} rows={3} className={textareaCls} />
                </div>

                {/* Linha 5: Tipo de Multa | Valor | Prazo (Dias) | Tipo de Juros | Valor | Prazo (Dias) */}
                <div className="flex gap-3">
                  <div className="flex-1">
                    <label htmlFor="config-boletos-tipo-de-multa" className={labelCls}>Tipo de Multa</label>
                    <select id="config-boletos-tipo-de-multa" value={form.tipoMulta} onChange={f("tipoMulta")} className={selectCls}>
                      <option value="">— Selecione —</option>
                      {TIPO_MULTA_OPCOES.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  </div>
                  <div className="w-28">
                    <label htmlFor="config-boletos-valor" className={labelCls}>Valor</label>
                    <input id="config-boletos-valor"
                      value={form.valorMulta}
                      onChange={f("valorMulta")}
                      onBlur={() => setForm(p => ({ ...p, valorMulta: toDecimal(p.valorMulta).toFixed(2).replace(".", ",") }))}
                      className={`${inputCls} text-right`}
                    />
                  </div>
                  <div className="w-28">
                    <label htmlFor="config-boletos-prazo-dias" className={labelCls}>Prazo (Dias)</label>
                    <input id="config-boletos-prazo-dias" value={form.prazoMultaDias} onChange={f("prazoMultaDias")} className={`${inputCls} text-right`} />
                  </div>
                  <div className="flex-1">
                    <label htmlFor="config-boletos-tipo-de-juros" className={labelCls}>Tipo de Juros</label>
                    <select id="config-boletos-tipo-de-juros" value={form.tipoJuros} onChange={f("tipoJuros")} className={selectCls}>
                      <option value="">— Selecione —</option>
                      {TIPO_JUROS_OPCOES.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  </div>
                  <div className="w-28">
                    <label htmlFor="config-boletos-valor-2" className={labelCls}>Valor</label>
                    <input id="config-boletos-valor-2"
                      value={form.valorJuros}
                      onChange={f("valorJuros")}
                      onBlur={() => setForm(p => ({ ...p, valorJuros: toDecimal(p.valorJuros).toFixed(2).replace(".", ",") }))}
                      className={`${inputCls} text-right`}
                    />
                  </div>
                  <div className="w-28">
                    <label htmlFor="config-boletos-prazo-dias-2" className={labelCls}>Prazo (Dias)</label>
                    <input id="config-boletos-prazo-dias-2" value={form.prazoJurosDias} onChange={f("prazoJurosDias")} className={`${inputCls} text-right`} />
                  </div>
                </div>

                {/* Linha 6: Usa API | Client_ID | Opção Pix */}
                <div className="flex gap-3 items-end">
                  <div className="w-40">
                    <label className={labelCls}>Usa API</label>
                    <div className="flex gap-3 mt-2">
                      <label className={checkLabelCls}>
                        <input type="radio" className={radioCls} name="usaApi" checked={form.usaApi}
                          onChange={() => setForm(p => ({ ...p, usaApi: true }))} />
                        Sim
                      </label>
                      <label className={checkLabelCls}>
                        <input type="radio" className={radioCls} name="usaApi" checked={!form.usaApi}
                          onChange={() => setForm(p => ({ ...p, usaApi: false }))} />
                        Não
                      </label>
                    </div>
                  </div>
                  <div className="flex-1">
                    <label htmlFor="config-boletos-client-id" className={labelCls}>Client_ID</label>
                    <input id="config-boletos-client-id" value={form.clientId} onChange={f("clientId")} disabled={!form.usaApi} className={`${inputCls} disabled:opacity-50 disabled:cursor-not-allowed`} />
                  </div>
                  <div className="w-48">
                    <label htmlFor="config-boletos-opcao-pix" className={labelCls}>Opção Pix</label>
                    <select id="config-boletos-opcao-pix" value={form.opcaoPix} onChange={f("opcaoPix")} className={selectCls}>
                      <option value="">— Selecione —</option>
                      {OPCAO_PIX_OPCOES.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  </div>
                </div>

                {/* Linha 7: Client Secret */}
                <div>
                  <label htmlFor="config-boletos-client-secret" className={labelCls}>Client Secret</label>
                  <input id="config-boletos-client-secret" value={form.clientSecret} onChange={f("clientSecret")} disabled={!form.usaApi} className={`${inputCls} disabled:opacity-50 disabled:cursor-not-allowed`} />
                </div>

                {/* Linha 8: Key User */}
                <div>
                  <label htmlFor="config-boletos-key-user" className={labelCls}>Key User</label>
                  <input id="config-boletos-key-user" value={form.keyUser} onChange={f("keyUser")} disabled={!form.usaApi} className={`${inputCls} disabled:opacity-50 disabled:cursor-not-allowed`} />
                </div>

                {/* Linha 9: Texto alternativo para envio de eMail */}
                <div>
                  <label htmlFor="config-boletos-texto-alternativo-para-envio-d" className={labelCls}>Texto alternativo para envio de eMail</label>
                  <textarea id="config-boletos-texto-alternativo-para-envio-d" value={form.textoAlternativoEmail} onChange={f("textoAlternativoEmail")} rows={3} className={textareaCls} />
                </div>

                {formError && <p className="text-xs text-red-500">{formError}</p>}
              </div>
              <div className={modalFooterCls}>
                <button type="button" onClick={closeModal} className={btnSecondaryCls}>Cancelar</button>
                {(editing ? pode.canEdit : pode.canCreate) && <button type="submit" disabled={saving} className={btnPrimaryCls}>
                  {saving ? <Loader2 size={15} className="animate-spin" /> : null}
                  Gravar
                </button>}
              </div>
            </form>
          </div>
        </Janela>
      )}
    </div>
  );
}
