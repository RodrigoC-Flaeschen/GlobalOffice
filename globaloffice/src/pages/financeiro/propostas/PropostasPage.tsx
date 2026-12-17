import { useState, useEffect, useRef, ChangeEvent } from "react";
import { Search, X, Plus, Pencil, CheckCircle2, XCircle, FileText, Printer, Trash2, Hash, Loader2, Upload, Image as ImageIcon } from "lucide-react";
import { api, getErrorMessage } from "../../../services/api";
import {
  inputCls,
  labelCls,
  btnPrimaryCls,
  btnSecondaryCls,
  iconBtnCls,
  iconBtnDangerCls,
  thCls,
  tdCls,
  tdIdCls,
  thIdCls,
  thAcoesCls,
  tdAcoesCls,
  trRowCls,
  tableCardCls,
  modalOverlayCls,
  modalBoxCls,
  modalHeaderCls,
  modalTitleCls,
  modalFooterCls,
  searchInputCls,
  textareaCls,
} from "../../../styles/form";
import { useToast } from "../../../hooks/useToast";
import { Toast } from "../../../components/common/Toast";
import { useConfirmDialog } from "../../../hooks/useConfirmDialog";
import { ConfirmDialog } from "../../../components/common/ConfirmDialog";
import { DateInput } from "../../../components/ui/DateInput";
import { IdBadge } from "../../../components/common/IdBadge";
import { htmlSeguro } from "../../../utils/htmlSeguro";
import { EtiquetaStatus } from "../../../components/ui/EtiquetaStatus";
import { formatarData as fmtDate, formatarMoeda as fmtMoney, formatarNumero as formatCurrencyBR } from "../../../utils/formatar";
import { Janela } from "../../../components/ui/Janela";
import { cor } from "../../../styles/cores";
import { useOrdenacao } from "../../../hooks/useOrdenacao";
import { ThOrdenavel } from "../../../components/ui/ThOrdenavel";
import { usePermission } from "../../../hooks/usePermission";

type PropostaStatus = "rascunho" | "enviada" | "aprovada" | "rejeitada";

interface Proposta {
  id: number;
  numero: string | null;
  cliente: string;
  valorTotal: number;
  data: string;
  encaminhamento: string | null;
  status: PropostaStatus;
  motivoRejeicao: string | null;
}

const statusLabel: Record<PropostaStatus, string> = {
  rascunho: "Rascunho",
  enviada: "Enviada",
  aprovada: "Aprovada",
  rejeitada: "Rejeitada",
};

interface ItemProposta {
  item: string;
  qtd: number;
  valor: number;
  desconto: number;
}

interface NovoItemDraft {
  item: string;
  qtd: string;
  valor: string;
  desconto: string;
}

const novoItemDraftVazio: NovoItemDraft = { item: "", qtd: "1", valor: "", desconto: "" };

const totalLinha = (item: { qtd: number; valor: number; desconto: number }) =>
  item.qtd * item.valor - item.desconto;

interface Servico {
  id: number;
  descricao: string;
  valor: number | null;
}

const normalizar = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const parseCurrencyBR = (s: string) =>
  parseFloat(s.replace(/\./g, "").replace(",", ".")) || 0;

const maskCurrencyInput = (raw: string) => {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  return formatCurrencyBR(parseInt(digits, 10) / 100);
};

export default function PropostasPage() {
  const pode = usePermission("propostas");
  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [dataProposta, setDataProposta] = useState("");
  const [dataEncaminhamento, setDataEncaminhamento] = useState("");
  const [numeroProposta, setNumeroProposta] = useState("");
  const [cliente, setCliente] = useState("");
  const [clienteId, setClienteId] = useState<number | null>(null);
  const [observacoes, setObservacoes] = useState("");
  const [logoProposta, setLogoProposta] = useState<string | null>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const { toast, showToast } = useToast();
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();

  const [editingId, setEditingId] = useState<number | null>(null);
  const [carregandoEdicao, setCarregandoEdicao] = useState(false);

  const [rejeitarModal, setRejeitarModal] = useState<{ id: number; motivo: string } | null>(null);
  const [salvandoRejeicao, setSalvandoRejeicao] = useState(false);

  const [previewModal, setPreviewModal] = useState<{ open: boolean; html: string }>({ open: false, html: "" });
  const previewIframeRef = useRef<HTMLIFrameElement>(null);
  const [gerandoPdfId, setGerandoPdfId] = useState<number | null>(null);

  const [itensProposta, setItensProposta] = useState<ItemProposta[]>([]);
  const [itensImplantacao, setItensImplantacao] = useState<ItemProposta[]>([]);
  const [novoItemProposta, setNovoItemProposta] = useState<NovoItemDraft>({ ...novoItemDraftVazio });
  const [novoItemImplantacao, setNovoItemImplantacao] = useState<NovoItemDraft>({ ...novoItemDraftVazio });

  const [showNumeracaoModal, setShowNumeracaoModal] = useState(false);
  const [numeroAtual, setNumeroAtual] = useState("1");
  const [formatoNumeracao, setFormatoNumeracao] = useState("PROP-{numero}/{ano}");
  const [salvandoNumeracao, setSalvandoNumeracao] = useState(false);
  const [salvandoProposta, setSalvandoProposta] = useState(false);

  const loadConfigProposta = () =>
    api.get("/v1/financeiro/config/propostas").then((res) => {
      const config = res.data?.data ?? res.data;
      if (config?.numeroAtual != null) setNumeroAtual(String(config.numeroAtual));
      if (config?.formatoNumeracao) setFormatoNumeracao(config.formatoNumeracao);
    }).catch(() => {});

  useEffect(() => {
    loadConfigProposta();
  }, []);

  const [propostas, setPropostas] = useState<Proposta[]>([]);

  const loadPropostas = () =>
    api.get("/v1/financeiro/propostas").then((res) => {
      const lista = Array.isArray(res.data) ? res.data : (res.data?.data ?? []);
      setPropostas(Array.isArray(lista) ? lista : []);
    }).catch(() => {});

  useEffect(() => {
    loadPropostas();
  }, []);

  // Cliente — autocomplete
  const [clienteSugestoes, setClienteSugestoes] = useState<{ id: number; nome: string }[]>([]);
  const [clienteDropdown, setClienteDropdown] = useState(false);
  const clienteRef = useRef<HTMLDivElement>(null);
  const skipClienteSearchRef = useRef(false);

  useEffect(() => {
    if (skipClienteSearchRef.current) { skipClienteSearchRef.current = false; return; }
    const q = cliente.trim();
    if (q.length < 2) { setClienteSugestoes([]); setClienteDropdown(false); return; }
    const timer = setTimeout(async () => {
      try {
        const res = await api.get("/v1/pessoas", { params: { nome: q, limit: 10, tipoCliente: "true" } });
        const lista = Array.isArray(res.data) ? res.data : (res.data?.data ?? []);
        setClienteSugestoes(lista.map((p: any) => ({ id: p.id, nome: p.nome })));
        setClienteDropdown(true);
      } catch { setClienteSugestoes([]); }
    }, 300);
    return () => clearTimeout(timer);
  }, [cliente]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (clienteRef.current && !clienteRef.current.contains(e.target as Node)) setClienteDropdown(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // Item — busca nos Serviços cadastrados (Cadastros > Serviços)
  const [servicos, setServicos] = useState<Servico[]>([]);

  useEffect(() => {
    api.get("/v1/cadastros/servicos").then((res) => {
      const lista = res.data?.data?.data ?? res.data?.data ?? res.data ?? [];
      setServicos(
        Array.isArray(lista)
          ? lista.map((s: any) => ({ id: s.id, descricao: s.descricao, valor: s.valor != null ? Number(s.valor) : null }))
          : []
      );
    }).catch(() => {});
  }, []);

  const buscarServicos = (q: string) => {
    const nq = normalizar(q.trim());
    if (!nq) return [];
    return servicos.filter((s) => normalizar(s.descricao).includes(nq)).slice(0, 20);
  };

  const [itemSugestoesProposta, setItemSugestoesProposta] = useState<Servico[]>([]);
  const [itemDropdownProposta, setItemDropdownProposta] = useState(false);
  const itemRefProposta = useRef<HTMLDivElement>(null);

  const [itemSugestoesImplantacao, setItemSugestoesImplantacao] = useState<Servico[]>([]);
  const [itemDropdownImplantacao, setItemDropdownImplantacao] = useState(false);
  const itemRefImplantacao = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (itemRefProposta.current && !itemRefProposta.current.contains(e.target as Node)) setItemDropdownProposta(false);
      if (itemRefImplantacao.current && !itemRefImplantacao.current.contains(e.target as Node)) setItemDropdownImplantacao(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const gerarProximoNumero = () =>
    formatoNumeracao
      .replace("{numero}", numeroAtual.padStart(4, "0"))
      .replace("{ano}", String(new Date().getFullYear()));

  const openNovaProposta = () => {
    setEditingId(null);
    setDataProposta("");
    setDataEncaminhamento("");
    setNumeroProposta(gerarProximoNumero());
    setCliente("");
    setClienteId(null);
    setObservacoes("");
    setLogoProposta(null);
    setItensProposta([]);
    setItensImplantacao([]);
    setNovoItemProposta({ ...novoItemDraftVazio });
    setNovoItemImplantacao({ ...novoItemDraftVazio });
    setShowModal(true);
  };

  const openEditarProposta = async (id: number) => {
    setCarregandoEdicao(true);
    try {
      const res = await api.get(`/v1/financeiro/propostas/${id}`);
      const p = res.data?.data ?? res.data;
      setEditingId(id);
      setDataProposta(p.data ? String(p.data).slice(0, 10) : "");
      setDataEncaminhamento(p.encaminhamento ? String(p.encaminhamento).slice(0, 10) : "");
      setNumeroProposta(p.numero ?? "");
      skipClienteSearchRef.current = true;
      setCliente(p.cliente ?? "");
      setClienteId(p.clienteId ?? null);
      setClienteDropdown(false);
      setObservacoes(p.observacoes ?? "");
      setLogoProposta(p.logo ?? null);
      setItensProposta((p.itensProposta ?? []).map((i: any) => ({
        item: i.item, qtd: Number(i.qtd), valor: Number(i.valor), desconto: Number(i.desconto),
      })));
      setItensImplantacao((p.itensImplantacao ?? []).map((i: any) => ({
        item: i.item, qtd: Number(i.qtd), valor: Number(i.valor), desconto: Number(i.desconto),
      })));
      setNovoItemProposta({ ...novoItemDraftVazio });
      setNovoItemImplantacao({ ...novoItemDraftVazio });
      setShowModal(true);
    } catch (err) {
      showToast("error", getErrorMessage(err));
    } finally {
      setCarregandoEdicao(false);
    }
  };

  const handleLogoChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      showToast("error", "Selecione um arquivo de imagem");
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => setLogoProposta(ev.target?.result as string);
    reader.readAsDataURL(file);
  };

  const confirmarNovoItem = (grid: "proposta" | "implantacao") => {
    const draft = grid === "proposta" ? novoItemProposta : novoItemImplantacao;
    if (!draft.item.trim()) {
      showToast("error", "Informe o item");
      return;
    }
    const novo: ItemProposta = {
      item: draft.item.trim(),
      qtd: parseFloat(draft.qtd) || 0,
      valor: parseCurrencyBR(draft.valor),
      desconto: parseCurrencyBR(draft.desconto),
    };
    if (grid === "proposta") {
      setItensProposta((prev) => [...prev, novo]);
      setNovoItemProposta({ ...novoItemDraftVazio });
      setItemDropdownProposta(false);
    } else {
      setItensImplantacao((prev) => [...prev, novo]);
      setNovoItemImplantacao({ ...novoItemDraftVazio });
      setItemDropdownImplantacao(false);
    }
  };

  const removerItem = (grid: "proposta" | "implantacao", idx: number) => {
    if (grid === "proposta") setItensProposta((prev) => prev.filter((_, i) => i !== idx));
    else setItensImplantacao((prev) => prev.filter((_, i) => i !== idx));
  };

  const filtered = propostas.filter((p) => {
    const term = search.toLowerCase();
    return (
      !term ||
      p.cliente.toLowerCase().includes(term) ||
      (p.numero ?? "").toLowerCase().includes(term) ||
      String(p.id).includes(term) ||
      statusLabel[p.status].toLowerCase().includes(term)
    );
  });
  const ordem = useOrdenacao(filtered);

  const totalItens = itensProposta.reduce((acc, i) => acc + totalLinha(i), 0);
  const totalImplantacao = itensImplantacao.reduce((acc, i) => acc + totalLinha(i), 0);
  const totalFinal = totalItens + totalImplantacao;

  const handleSave = async () => {
    if (!clienteId) { showToast("error", "Selecione o cliente da proposta"); return; }
    setSalvandoProposta(true);
    try {
      const payload = {
        clienteId,
        data: dataProposta,
        encaminhamento: dataEncaminhamento || null,
        numero: numeroProposta,
        observacoes,
        logo: logoProposta,
        itensProposta,
        itensImplantacao,
      };
      if (editingId) {
        await api.put(`/v1/financeiro/propostas/${editingId}`, payload);
        showToast("success", "Proposta atualizada com sucesso.");
      } else {
        await api.post("/v1/financeiro/propostas", payload);
        showToast("success", "Proposta gravada com sucesso.");
        await loadConfigProposta();
      }
      setShowModal(false);
      await loadPropostas();
    } catch (err) {
      showToast("error", getErrorMessage(err));
    } finally {
      setSalvandoProposta(false);
    }
  };

  const handleAceitar = async (p: Proposta) => {
    try {
      await api.put(`/v1/financeiro/propostas/${p.id}/status`, { status: "aprovada" });
      showToast("success", "Proposta marcada como aceita.");
      await loadPropostas();
    } catch (err) {
      showToast("error", getErrorMessage(err));
    }
  };

  const abrirRejeitar = (p: Proposta) => setRejeitarModal({ id: p.id, motivo: p.motivoRejeicao ?? "" });

  const confirmarRejeicao = async () => {
    if (!rejeitarModal) return;
    setSalvandoRejeicao(true);
    try {
      await api.put(`/v1/financeiro/propostas/${rejeitarModal.id}/status`, {
        status: "rejeitada",
        motivoRejeicao: rejeitarModal.motivo,
      });
      showToast("success", "Proposta marcada como rejeitada.");
      setRejeitarModal(null);
      await loadPropostas();
    } catch (err) {
      showToast("error", getErrorMessage(err));
    } finally {
      setSalvandoRejeicao(false);
    }
  };

  const handleExcluir = (p: Proposta) => {
    askConfirm({
      message: `Excluir a proposta ${p.numero ?? p.id}?`,
      onConfirm: async () => {
        // A janela só fecha no fim, mostrando o andamento enquanto grava.
        try {
          try {
            await api.delete(`/v1/financeiro/propostas/${p.id}`);
            showToast("success", "Proposta excluída com sucesso.");
            await loadPropostas();
          } catch (err) {
            showToast("error", getErrorMessage(err));
          }
        } finally {
          closeDialog();
        }
      },
    });
  };

  const handleGerarPdf = async (p: Proposta) => {
    setGerandoPdfId(p.id);
    try {
      const res = await api.get(`/v1/financeiro/propostas/${p.id}`);
      const d = res.data?.data ?? res.data;
      const itensPropostaD = (d.itensProposta ?? []) as ItemProposta[];
      const itensImplantacaoD = (d.itensImplantacao ?? []) as ItemProposta[];

      const linhasTabela = (itens: ItemProposta[]) =>
        itens.map((i) => `
          <tr>
            <td>${i.item}</td>
            <td style="text-align:right">${i.qtd}</td>
            <td style="text-align:right">${fmtMoney(i.valor)}</td>
            <td style="text-align:right">${fmtMoney(i.desconto)}</td>
            <td style="text-align:right">${fmtMoney(totalLinha(i))}</td>
          </tr>`).join("");

      const blocoTabela = (titulo: string, itens: ItemProposta[]) => itens.length === 0 ? "" : `
        <div class="grupo-titulo">${titulo}</div>
        <table>
          <thead><tr><th>Item</th><th style="text-align:right">Qtd</th><th style="text-align:right">Valor</th><th style="text-align:right">Desconto</th><th style="text-align:right">Total</th></tr></thead>
          <tbody>${linhasTabela(itens)}</tbody>
        </table>`;

      const totalGeral = [...itensPropostaD, ...itensImplantacaoD].reduce((acc, i) => acc + totalLinha(i), 0);
      const numero = d.numero || "____/____";
      const dataFormatada = fmtDate(d.data);

      const cssBase = `*{box-sizing:border-box;margin:0;padding:0}html{background-color:#fff;color-scheme:light}body{font-family:Arial,sans-serif;font-size:12px;color:#222;padding:32px;background-color:#fff;line-height:1.5}
.header-bar{display:flex;justify-content:space-between;align-items:center;margin-bottom:24px;padding-bottom:12px;border-bottom:2px solid ${cor.brand600}}
.system-name{font-size:26px;font-weight:800;color:${cor.brand600};letter-spacing:-0.5px}
.cover{text-align:center;min-height:800px;display:flex;flex-direction:column}
.cover-top{padding:8px 0 0}
.cover-middle{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:16px 0}
.cover-bottom{padding:0 0 8px}
.cover-logo{max-height:220px;max-width:520px;margin:0 auto;display:block}
.cover-title{font-size:32px;font-weight:800;color:${cor.brand600};margin-bottom:20px;text-align:right}
.cover-objeto-label{font-size:18px;font-weight:800;text-transform:uppercase;color:#333;margin-bottom:8px;text-align:left}
.cover-objeto{font-size:17px;color:#333;text-align:right}
.cover-cliente-label{font-size:18px;font-weight:800;text-transform:uppercase;color:#333;margin-bottom:12px;text-align:left;width:100%}
.cover-cliente{font-size:24px;font-weight:800;color:#222;text-transform:uppercase}
.meta-box{background:${cor.brand25};border:1px solid ${cor.brand200};border-radius:6px;padding:14px 18px;margin-bottom:20px;font-size:15px;color:${cor.gray700};display:grid;grid-template-columns:1fr 1fr;gap:8px;text-align:left}
.intro-block{page-break-inside:avoid;break-inside:avoid;text-align:left;font-size:15px}
.section-title{font-size:15px;font-weight:800;color:${cor.brand600};border-bottom:2px solid ${cor.brand200};padding-bottom:6px;margin:28px 0 12px;page-break-after:avoid;break-after:avoid}
.section-title.page-start{page-break-before:always}
.pic{max-width:100%;margin:12px 0;border:1px solid ${cor.gray200};border-radius:4px;display:block}
.signature-pic{max-height:70px;display:block;margin:0 auto 4px}
.subsection-title{font-size:13px;font-weight:800;color:#333;margin:18px 0 6px;page-break-after:avoid;break-after:avoid}
p{margin:0 0 10px;text-align:justify}
ul.bullets{margin:8px 0 8px 4px;padding-left:16px}
ul.bullets li{margin:4px 0}
.grupo-titulo{font-size:13px;font-weight:800;color:${cor.brand600};background:${cor.brand50};border:1px solid ${cor.brand200};padding:6px 10px;border-radius:4px;margin:16px 0 6px;page-break-after:avoid;break-after:avoid}
table{width:100%;border-collapse:collapse;margin-top:4px;font-size:11px}
th{background:${cor.gray100};text-align:left;padding:5px 8px;font-size:9px;text-transform:uppercase;color:#666;border:1px solid #ddd}
td{padding:5px 8px;border:1px solid ${cor.gray200}}tr:nth-child(even) td{background:${cor.gray50}}
.total{margin-top:16px;text-align:right;font-size:15px;font-weight:800;color:${cor.brand600}}
.obs{margin-top:16px;font-size:11px;color:#444;white-space:pre-wrap}
.closing-block{page-break-inside:avoid;break-inside:avoid}
.condicoes{margin-top:20px}
.condicoes strong{display:block;margin-bottom:2px}
.signature{margin-top:48px;text-align:center;font-size:12px}
.signature .nome{font-weight:800;font-size:13px}
.signature .cargo{color:#555;margin:2px 0}
.footer{margin-top:24px;font-size:10px;color:#bbb;text-align:right;border-top:1px solid #eee;padding-top:8px}
@page{size:A4;margin:0}
@media print{body{padding:48px 56px;box-decoration-break:clone;-webkit-box-decoration-break:clone}}`;

      const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"/><title>Proposta ${numero}</title><style>${cssBase}</style></head><body>
        <div class="header-bar"><div class="system-name">GlobalOffice</div></div>

        <div class="cover">
          <div class="cover-top">
            <div class="cover-title">Proposta Comercial</div>
            <div class="cover-objeto-label">Objeto</div>
            <div class="cover-objeto">Implantação de sistema de Gestão de Escritório de Advocacia - Processos judiciais</div>
          </div>

          <div class="cover-middle">
            <div class="cover-cliente-label">Contratante</div>
            ${d.logo
              ? `<img class="cover-logo" src="${d.logo}" alt="${d.cliente ?? "Logo do cliente"}" />`
              : `<div class="cover-cliente">${d.cliente ?? "—"}</div>`}
          </div>

          <div class="cover-bottom">
            <div class="intro-block">
              <div class="meta-box">
                <div><strong>Proposta nº:</strong> ${numero}</div>
                <div><strong>Data:</strong> ${dataFormatada}</div>
                <div><strong>Cliente:</strong> ${d.cliente ?? "—"}</div>
                <div><strong>Assunto:</strong> Proposta Sistema Global Office.</div>
              </div>

              <p>Conforme conversamos, apresentamos a seguir proposta para o fornecimento de sistema de gestão de escritórios de advocacia, o Global Office.</p>
            </div>
          </div>
        </div>

        <div class="section-title page-start">Descrição dos Sistemas e Serviços</div>
        <p>O sistema aqui proposto é uma completa ferramenta de gestão de processos judiciais cujas principais características são a facilidade de uso e a integração com informações processuais geradas nos tribunais e publicações nos diários.</p>
        <p>Aqui apresentamos os recursos do Global Office Jurídico – módulo de gestão de processos, Global Office Financeiro, uma completa ferramenta de gestão financeira e o Global Office Administração, composto de diversas funcionalidades tais como a integração das Agendas do sistema, gestão de Atendimento e muito mais.</p>

        <div class="subsection-title">Global Office Jurídico</div>
        <p>O Global Office Jurídico é um completo sistema de gestão de informações processuais e administrativas para automação de escritório, departamentos jurídicos, procuradorias e assessorias jurídicas. Suas características funcionais possibilitam a integração de todas as informações de relevância e o acesso a relatórios operacionais e gerenciais, fornecendo ao gestor recursos importantes para a tomada de decisões.</p>
        <p>As funcionalidades principais deste sistema passam pelo cadastramento dos processos judiciais e administrativos, seus andamentos, prazos, compromissos e controle financeiro. Dispõe também de um rígido controle de acesso, manipulação de documentos em diversos formatos, avisos e alertas de situações importantes, atualização automática de leitura de diários oficiais.</p>
        <p>O Controle processual dispõe dos recursos para o cadastro de processos de diferentes matérias, controle de andamentos e acompanhamento processual, consultas diversas com filtros configurados pelo usuário, integração com documentos e imagens de peças digitalizadas, envio de notificações por e-mail, controle financeiro, custas processuais, honorários periciais e advocatícios, provisionamento de valores. Gestão de banco de horas com cronômetros especiais, gestão e distribuição de tarefas, informações integradas para atendimento ao cliente, gestão de acordos, audiências, cobrança judicial e extrajudicial e vários outros recursos que auxiliarão na gestão dos processos.</p>
        <p>Associado à gestão dos processos, disponibilizamos um robô de captura das comunicações dos processos publicadas pelo DJEN (Diário de Justiça Eletrônico Nacional). A ação desse robô, além de salvar o histórico das comunicações dos processos, envia notificação por e-mail aos Advogados e complementa essas informações com o auxílio da Inteligência Artificial (IA) para a identificação de alertas e prazos que, por ventura, possam existir no teor das comunicações. Essas informações são salvas em banco de dados e também noticiadas por e-mail aos Advogados.</p>
        <p>Por conta dos diversos custos envolvidos no processo de captura das comunicações, a definição dos valores está diretamente relacionada à quantidade de chaves de busca que é composta pelo número do processo cadastrado, e essa quantidade definirá os valores do módulo Jurídico.</p>
        <p>Está disponibilizado recurso de integração com a função "Gestão de tarefas" onde o gestor/controller poderá configurar termos para que o sistema gere alertas e distribua tarefas entre os usuários.</p>
        <p>Diversos gráficos no formato "Dashboard" para apresentações e facilitar a gestão dos processos.</p>
        <img class="pic" src="/images/propostas/dashboard-juridico.png" alt="Dashboard Global Office Jurídico" />

        <div class="subsection-title">Global Office Financeiro</div>
        <p>O Global Office Financeiro é um sistema formado por um conjunto de funcionalidades que proporcionam um total controle de receitas, despesas e fluxo de caixa.</p>
        <p><strong>Receitas —</strong> É o módulo de controle de contas a receber, mantendo o cadastro de clientes, faturas, orçamentos, etc., permitindo a classificação dos títulos em contas e centros de custos que facilitam a administração. Possibilita a impressão de relatórios gerenciais e operacionais e recursos especiais para a geração da nota fiscal eletrônica NFe e ainda a gestão de boletos bancários.</p>
        <p><strong>Despesas —</strong> É o módulo de controle de contas a pagar, mantendo o cadastro de fornecedores, faturas, etc., permitindo a classificação dos títulos em contas e departamento que facilitam a administração. Possibilita a impressão de relatórios gerenciais e operacionais, utilizando-se de um gerador de relatórios onde o próprio usuário define o layout dos documentos.</p>
        <p><strong>Fluxo de Caixa —</strong> É o módulo de integração das informações geradas nos módulos de Despesas e Receitas. Possibilita o registro de lançamentos de Crédito ou Débito para manutenção das contas, emissão de relatórios gerenciais financeiros, extratos de contas e o fluxo de caixa com foco diário ou mensal.</p>
        <p><strong>Boletos bancários —</strong> Geração de boletos avulsos e integrados com o módulo de receitas para o envio de boletos por e-mail aos clientes. Preparado para geração do arquivo de remessa para integração com sistema dos bancos para registro e gestão dos boletos bancários.</p>
        <p><strong>Contas —</strong> Criação de plano de contas financeiras, contas título e contas movimento, para utilização na quitação dos títulos a receber e/ou a pagar. Geração de relatórios gerenciais e operacionais e mais lançamentos avulsos para uma perfeita conciliação bancária.</p>
        <p><strong>Contratos —</strong> Gestão de contratos de prestação de serviço com o controle de vencimento, reajustes e geração de prévias de registros de receita, facilitando os lançamentos periódicos e repetitivos.</p>
        <p><strong>Gestão —</strong> Com configurações parametrizadas e a integração aos módulos de receitas e despesas, o usuário terá informações gerenciais para análise e tomada de decisões baseados em fluxo de caixa, demonstrativo de resultados – DRE e diversos relatórios gerenciais.</p>
        <p>Todos os módulos estão integrados evitando, assim, a figura do duplo lançamento. Diversos gráficos no formato "Dashboard" para apresentações e facilitar a gestão das finanças do escritório. Consultas especializadas como DRE (Demonstrativo de resultados) e Fluxo de caixa dão ao gestor visão plena e completa para avaliação dos resultados no escritório.</p>
        <img class="pic" src="/images/propostas/dashboard-financeiro.png" alt="Dashboard Global Office Financeiro" />

        <div class="subsection-title">Global Office Administração</div>
        <p>O Global Office Administração é um sistema formado por um conjunto de funcionalidades que proporcionam a gestão e controle de compromissos, tarefas, atendimentos aos clientes com informações centralizadas e a geração de documentos padronizados e outros recursos.</p>
        <p><strong>Agendas —</strong> Dispõe de várias agendas para as diferentes aplicações, desde compromissos pessoais até os vinculados a atendimentos ou tarefas distribuídas aos usuários. Disponibiliza um Calendário geral onde serão apresentados em tela todos os eventos vinculados às datas gerados pelo sistema.</p>
        <p><strong>Atendimento —</strong> Centraliza em uma única tela todas as informações necessárias para um atendente prestar informações aos clientes, registrando o chamado, distribuindo tarefas, gerando evento nas agendas e muito mais.</p>
        <p><strong>Documentos padronizados —</strong> Gerador de documentos versátil com a integração das informações do banco de dados, podendo ser gerados documentos editados pelo próprio usuário "mesclando" informações já cadastradas, como dados dos clientes, processos e financeiros.</p>
        <p><strong>Gestão de Tarefas —</strong> Um completo mecanismo de distribuição de tarefas aos usuários do sistema definindo metas e procedimentos. Com recursos de manipulação dos eventos em Quadro Kanban, é fácil a administração das tarefas bem como a organização das fases. Dispõe de recursos de criação de fluxos diversos personalizando o WorkFlow a ser utilizado em diversas ações dentro do fluxo operacional do escritório. Esses fluxos poderão ser vinculados às operações nos módulos Jurídico e Financeiro.</p>
        <p>Para todos os módulos, existem recursos para a definição de usuários com perfil específico e permissões de acesso/utilização; criação de um registro de todas as transações; senhas parametrizáveis.</p>

        <div class="section-title">Segurança</div>
        <ul class="bullets">
          <li>O sistema possui segurança por perfil de acesso aos dados cadastrados no sistema - este perfil é definido pelo administrador do sistema e define as funcionalidades que o usuário poderá utilizar;</li>
          <li>Possui identificação por login e senha com níveis de acesso diferenciados, prazo para expiração, horários com permissão de acesso;</li>
          <li>Registra todas as movimentações no sistema em tabelas com as informações de inclusões, alterações e exclusões de dados.</li>
        </ul>

        <div class="section-title">Investimento</div>
        ${blocoTabela("Sistemas", itensPropostaD)}
        ${blocoTabela("Implantação e treinamento", itensImplantacaoD)}
        <div class="total">Total: ${fmtMoney(totalGeral)}</div>

        <div class="subsection-title">Implantação</div>
        <p>O serviço de implantação será realizado com a configuração de acesso ao sistema em nossos servidores, configuração das chaves de busca em nosso robô de captura das publicações/comunicações e validação de todo ambiente de produção.</p>

        <div class="subsection-title">Treinamento</div>
        <p>O serviço de treinamento será realizado em uma sessão com previsão de duração de 4 horas, remotamente, com recursos de sala de reunião, em data e horário estabelecidos em comum acordo com o cliente, com número de participantes ilimitado, onde serão apresentados todos os recursos e funcionalidades do sistema bem como os padrões e fundamentos do seu funcionamento. Após o treinamento estará disponível o serviço de suporte.</p>

        <div class="subsection-title">Suporte</div>
        <p>O serviço de suporte será prestado em horário comercial. Será criado um grupo de WhatsApp para centralizar e organizar os chamados de suporte bem como o registro de atendimento e resposta aos chamados. Não há limites de chamados e os custos do suporte já estão incluídos no valor da licença de uso dos sistemas.</p>

        <div class="closing-block">
          <div class="condicoes">
            <strong>Condições de Pagamento</strong>
            <p>Implantação: à vista, após a realização do serviço de disponibilização e acesso.<br/>
            Sistema: primeira parcela no dia 1º do mês subsequente à implantação e as demais todo dia 1º dos meses subsequentes.</p>

            <strong>Prazo para disponibilização</strong>
            <p>Sistemas, Implantação e treinamento: imediato.</p>

            <strong>Validade da Proposta</strong>
            <p>Esta proposta é válida por 7 (sete) dias.</p>
          </div>

          ${d.observacoes ? `<div class="obs"><strong>Observações:</strong><br/>${d.observacoes}</div>` : ""}

          <p>À disposição para mais esclarecimentos.</p>

          <div class="signature">
            <img class="signature-pic" src="/images/propostas/assinatura-eduardo.png" alt="Assinatura" />
            <div class="nome">Eduardo Flaeschen</div>
            <div class="cargo">Diretor de Tecnologia</div>
            <div>eduardo@qualidatainformatica.com.br · +55 61 98203-2122</div>
          </div>
        </div>
      </body></html>`;

      setPreviewModal({ open: true, html });
    } catch (err) {
      showToast("error", getErrorMessage(err));
    } finally {
      setGerandoPdfId(null);
    }
  };

  const handleImprimirDaPrevia = () => {
    previewIframeRef.current?.contentWindow?.print();
  };

  const handleSalvarNumeracao = async () => {
    setSalvandoNumeracao(true);
    try {
      await api.put("/v1/financeiro/config/propostas", { numeroAtual, formatoNumeracao });
      setShowNumeracaoModal(false);
      showToast("success", "Numeração gravada com sucesso.");
    } catch (err) {
      showToast("error", getErrorMessage(err));
    } finally {
      setSalvandoNumeracao(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-gray-800 dark:text-white">Propostas</h1>
        <div className="flex items-center gap-2">
          <button className={btnSecondaryCls} onClick={() => setShowNumeracaoModal(true)}>
            <Hash className="w-4 h-4" />
            Numeração Atual
          </button>
          {pode.canCreate && <button className={btnPrimaryCls} onClick={openNovaProposta}>
            <Plus size={16} />
            Novo
          </button>}
        </div>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <input
          className={searchInputCls}
          placeholder="Buscar por ID, cliente ou status..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {search && (
          <button aria-label="Limpar"
            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
            onClick={() => setSearch("")}
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className={tableCardCls}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 dark:bg-gray-700/50">
              <tr>
                <ThOrdenavel ordem={ordem} campo="data" className={thCls}>Data</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="cliente" className={thCls}>Cliente</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="numero" className={thCls}>Proposta</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="encaminhamento" className={thCls}>Encaminhamento</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="status" className={thCls}>Situação</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="motivoRejeicao" className={thCls}>Rejeição</ThOrdenavel>
                <ThOrdenavel ordem={ordem} campo="id" className={thIdCls}>Id</ThOrdenavel>
                <th className={thAcoesCls}>Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} className={tdCls + " text-center py-8"}>
                    Nenhuma proposta encontrada.
                  </td>
                </tr>
              )}
              {ordem.itens.map((p) => (
                <tr key={p.id} className={trRowCls}>
                  <td className={tdCls}>{fmtDate(p.data)}</td>
                  <td className={tdCls}>{p.cliente}</td>
                  <td className={tdCls}>{p.numero || "—"}</td>
                  <td className={tdCls}>{p.encaminhamento ? fmtDate(p.encaminhamento) : "—"}</td>
                  <td className={tdCls}>
                    <EtiquetaStatus status={p.status} rotulo={statusLabel[p.status]} />
                  </td>
                  <td className={tdCls}>{p.motivoRejeicao || "—"}</td>
                  <td className={tdIdCls}><IdBadge id={p.id} /></td>
                  <td className={tdAcoesCls}>
                    <div className="flex items-center justify-center gap-1">
                      <button className={iconBtnCls} onClick={() => openEditarProposta(p.id)} title="Editar" disabled={carregandoEdicao}>
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button className={iconBtnCls} onClick={() => handleAceitar(p)} title="Marcar como Aceita">
                        <CheckCircle2 className="w-4 h-4" />
                      </button>
                      <button className={iconBtnCls} onClick={() => abrirRejeitar(p)} title="Marcar como Rejeitada">
                        <XCircle className="w-4 h-4" />
                      </button>
                      <button className={iconBtnCls} onClick={() => handleGerarPdf(p)} title="Gerar PDF" disabled={gerandoPdfId === p.id}>
                        {gerandoPdfId === p.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
                      </button>
                      {pode.canDelete && <button className={iconBtnDangerCls} onClick={() => handleExcluir(p)} title="Excluir">
                        <Trash2 className="w-4 h-4" />
                      </button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showNumeracaoModal && (
        <Janela aoFechar={() => setShowNumeracaoModal(false)} className={modalOverlayCls}>
          <div className={modalBoxCls}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>Numeração Atual</h2>
              <button aria-label="Fechar"
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                onClick={() => setShowNumeracaoModal(false)}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="propostas-numero-atual" className={labelCls}>Número Atual</label>
                  <input id="propostas-numero-atual"
                    className={inputCls}
                    type="text"
                    placeholder="Ex.: 305"
                    value={numeroAtual}
                    onChange={(e) => setNumeroAtual(e.target.value)}
                  />
                  <p className="text-xs text-gray-400 mt-1">A próxima proposta criada vai seguir a partir deste número.</p>
                </div>
                <div>
                  <label htmlFor="propostas-formato-da-numeracao" className={labelCls}>Formato da Numeração</label>
                  <input id="propostas-formato-da-numeracao"
                    className={inputCls}
                    placeholder="Ex.: PROP-{numero}/{ano}"
                    value={formatoNumeracao}
                    onChange={(e) => setFormatoNumeracao(e.target.value)}
                  />
                  <p className="text-xs text-gray-400 mt-1">
                    Use <span className="font-mono">{"{numero}"}</span> e <span className="font-mono">{"{ano}"}</span>. Exemplo: {formatoNumeracao.replace("{numero}", numeroAtual.padStart(4, "0")).replace("{ano}", "2026")}
                  </p>
                </div>
              </div>
            </div>

            <div className={modalFooterCls}>
              <button className={btnSecondaryCls} onClick={() => setShowNumeracaoModal(false)}>
                Cancelar
              </button>
              {pode.canEdit && <button className={btnPrimaryCls} onClick={handleSalvarNumeracao} disabled={salvandoNumeracao}>
                {salvandoNumeracao ? <Loader2 size={15} className="animate-spin" /> : null}
                Gravar
              </button>}
            </div>
          </div>
        </Janela>
      )}

      {showModal && (
        <Janela aoFechar={() => setShowModal(false)} className={modalOverlayCls}>
          <div className={modalBoxCls}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>{editingId ? "Editar Proposta" : "Nova Proposta"}</h2>
              <button aria-label="Fechar"
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                onClick={() => setShowModal(false)}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="grid grid-cols-5 gap-4">
                <div ref={clienteRef} className="relative col-span-2">
                  <label htmlFor="propostas-cliente" className={labelCls}>Cliente</label>
                  <input id="propostas-cliente"
                    className={inputCls}
                    placeholder="Selecione o cliente da proposta"
                    value={cliente}
                    onChange={(e) => { setCliente(e.target.value); setClienteId(null); setClienteDropdown(true); }}
                    onFocus={() => clienteSugestoes.length > 0 && setClienteDropdown(true)}
                    autoComplete="off"
                  />
                  {clienteDropdown && clienteSugestoes.length > 0 && (
                    <ul className="absolute z-50 top-full left-0 right-0 mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg shadow-lg max-h-48 overflow-y-auto text-xs">
                      {clienteSugestoes.map((c) => (
                        <li
                          key={c.id}
                          className="px-3 py-2 cursor-pointer hover:bg-brand-50 dark:hover:bg-brand-900/20 hover:text-brand-600 dark:hover:text-brand-400 text-gray-700 dark:text-gray-300"
                          onMouseDown={() => { skipClienteSearchRef.current = true; setCliente(c.nome); setClienteId(c.id); setClienteSugestoes([]); setClienteDropdown(false); }}
                        >
                          {c.nome}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div>
                  <label htmlFor="propostas-data-proposta" className={labelCls}>Data Proposta</label>
                  <DateInput id="propostas-data-proposta" value={dataProposta} onChange={(e) => setDataProposta(e.target.value)} />
                </div>
                <div>
                  <label htmlFor="propostas-encaminhamento" className={labelCls}>Encaminhamento</label>
                  <DateInput id="propostas-encaminhamento" value={dataEncaminhamento} onChange={(e) => setDataEncaminhamento(e.target.value)} />
                </div>
                <div>
                  <label className={labelCls}>Nº Proposta</label>
                  <div className="px-2.5 py-1.5 text-sm text-gray-800 dark:text-white">{numeroProposta || "—"}</div>
                </div>
              </div>

              <div>
                <label className={labelCls}>Logo do Cliente</label>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    className={btnSecondaryCls + " text-xs py-1.5 px-3"}
                    onClick={() => logoInputRef.current?.click()}
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {logoProposta ? "Trocar arquivo" : "Selecionar arquivo"}
                  </button>
                  {logoProposta ? (
                    <div className="relative">
                      <img
                        src={logoProposta}
                        alt="Logo do cliente"
                        className="h-11 max-w-[140px] object-contain rounded-lg border border-gray-200 dark:border-gray-600 bg-white p-1"
                      />
                      <button
                        type="button"
                        onClick={() => setLogoProposta(null)}
                        className="absolute -top-2 -right-2 bg-red-500 hover:bg-red-600 text-white rounded-full p-0.5"
                        title="Remover logo"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ) : (
                    <span className="flex items-center gap-1.5 text-xs text-gray-400">
                      <ImageIcon className="w-4 h-4" />
                      Nenhum arquivo selecionado
                    </span>
                  )}
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleLogoChange}
                  />
                </div>
              </div>

              <div className="rounded-xl border border-blue-100 dark:border-blue-900/40 bg-blue-50/40 dark:bg-blue-900/10 p-3">
                <p className="text-xs font-semibold text-blue-700 dark:text-blue-400 uppercase tracking-wide flex items-center gap-1.5 mb-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-500 inline-block" />
                  Itens da Proposta
                </p>
                <div className="mb-2 flex gap-2 items-end">
                  <div ref={itemRefProposta} className="relative flex-1">
                    <label htmlFor="propostas-item" className={labelCls}>Item</label>
                    <input id="propostas-item"
                      className={inputCls}
                      placeholder="Selecione o serviço"
                      value={novoItemProposta.item}
                      onChange={(e) => {
                        const val = e.target.value;
                        setNovoItemProposta({ ...novoItemProposta, item: val });
                        setItemSugestoesProposta(buscarServicos(val));
                        setItemDropdownProposta(true);
                      }}
                      onFocus={() => { setItemSugestoesProposta(buscarServicos(novoItemProposta.item)); setItemDropdownProposta(true); }}
                      autoComplete="off"
                    />
                    {itemDropdownProposta && itemSugestoesProposta.length > 0 && (
                      <ul className="absolute z-50 top-full left-0 right-0 mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg shadow-lg max-h-48 overflow-y-auto text-xs">
                        {itemSugestoesProposta.map((s) => (
                          <li
                            key={s.id}
                            className="px-3 py-2 cursor-pointer hover:bg-brand-50 dark:hover:bg-brand-900/20 hover:text-brand-600 dark:hover:text-brand-400 text-gray-700 dark:text-gray-300 flex items-center justify-between gap-2"
                            onMouseDown={() => {
                              setNovoItemProposta({ ...novoItemProposta, item: s.descricao, valor: s.valor != null ? formatCurrencyBR(s.valor) : novoItemProposta.valor });
                              setItemDropdownProposta(false);
                            }}
                          >
                            <span>{s.descricao}</span>
                            {s.valor != null && <span className="text-gray-400 shrink-0">{fmtMoney(s.valor)}</span>}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <div className="w-10 shrink-0">
                    <label htmlFor="propostas-qtd" className={labelCls}>Qtd</label>
                    <input id="propostas-qtd"
                      className={inputCls + " text-right px-1"}
                      type="text"
                      inputMode="numeric"
                      value={novoItemProposta.qtd}
                      onChange={(e) => setNovoItemProposta({ ...novoItemProposta, qtd: e.target.value })}
                    />
                  </div>
                  <div className="w-28 shrink-0">
                    <label htmlFor="propostas-valor" className={labelCls}>Valor</label>
                    <div className="relative">
                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-gray-400 pointer-events-none">R$</span>
                      <input id="propostas-valor"
                        className={inputCls + " text-right pl-7"}
                        type="text"
                        inputMode="numeric"
                        placeholder="0,00"
                        value={novoItemProposta.valor}
                        onChange={(e) => setNovoItemProposta({ ...novoItemProposta, valor: maskCurrencyInput(e.target.value) })}
                      />
                    </div>
                  </div>
                  <div className="w-28 shrink-0">
                    <label htmlFor="propostas-desconto" className={labelCls}>Desconto</label>
                    <div className="relative">
                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-gray-400 pointer-events-none">R$</span>
                      <input id="propostas-desconto"
                        className={inputCls + " text-right pl-7"}
                        type="text"
                        inputMode="numeric"
                        placeholder="0,00"
                        value={novoItemProposta.desconto}
                        onChange={(e) => setNovoItemProposta({ ...novoItemProposta, desconto: maskCurrencyInput(e.target.value) })}
                      />
                    </div>
                  </div>
                  <button
                    className={btnSecondaryCls + " text-xs py-1.5 px-3 shrink-0"}
                    onClick={() => confirmarNovoItem("proposta")}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Incluir
                  </button>
                </div>
                <div className={tableCardCls}>
                  <table className="w-full">
                    <thead className="bg-gray-50 dark:bg-gray-700/50">
                      <tr>
                        <th className={thCls}>Item</th>
                        <th className={thCls + " text-right"}>Qtd</th>
                        <th className={thCls + " text-right"}>Valor</th>
                        <th className={thCls + " text-right"}>Desconto</th>
                        <th className={thCls + " text-right"}>Total</th>
                        <th className={thAcoesCls}>Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                      {itensProposta.length === 0 && (
                        <tr>
                          <td colSpan={6} className={tdCls + " text-center py-4"}>Nenhum item incluído.</td>
                        </tr>
                      )}
                      {itensProposta.map((item, i) => (
                        <tr key={i} className={trRowCls}>
                          <td className={tdCls}>{item.item}</td>
                          <td className={tdCls + " text-right"}>{item.qtd}</td>
                          <td className={tdCls + " text-right"}>{fmtMoney(item.valor)}</td>
                          <td className={tdCls + " text-right"}>{fmtMoney(item.desconto)}</td>
                          <td className={tdCls + " text-right font-medium"}>{fmtMoney(totalLinha(item))}</td>
                          <td className={tdAcoesCls}>
                            <div className="flex items-center justify-center">
                              <button className={iconBtnDangerCls} onClick={() => removerItem("proposta", i)} title="Remover">
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="rounded-xl border border-purple-100 dark:border-purple-900/40 bg-purple-50/40 dark:bg-purple-900/10 p-3">
                <p className="text-xs font-semibold text-purple-700 dark:text-purple-400 uppercase tracking-wide flex items-center gap-1.5 mb-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-purple-500 inline-block" />
                  Itens de Implantação
                </p>
                <div className="mb-2 flex gap-2 items-end">
                  <div ref={itemRefImplantacao} className="relative flex-1">
                    <label htmlFor="propostas-item-2" className={labelCls}>Item</label>
                    <input id="propostas-item-2"
                      className={inputCls}
                      placeholder="Selecione o serviço"
                      value={novoItemImplantacao.item}
                      onChange={(e) => {
                        const val = e.target.value;
                        setNovoItemImplantacao({ ...novoItemImplantacao, item: val });
                        setItemSugestoesImplantacao(buscarServicos(val));
                        setItemDropdownImplantacao(true);
                      }}
                      onFocus={() => { setItemSugestoesImplantacao(buscarServicos(novoItemImplantacao.item)); setItemDropdownImplantacao(true); }}
                      autoComplete="off"
                    />
                    {itemDropdownImplantacao && itemSugestoesImplantacao.length > 0 && (
                      <ul className="absolute z-50 top-full left-0 right-0 mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg shadow-lg max-h-48 overflow-y-auto text-xs">
                        {itemSugestoesImplantacao.map((s) => (
                          <li
                            key={s.id}
                            className="px-3 py-2 cursor-pointer hover:bg-brand-50 dark:hover:bg-brand-900/20 hover:text-brand-600 dark:hover:text-brand-400 text-gray-700 dark:text-gray-300 flex items-center justify-between gap-2"
                            onMouseDown={() => {
                              setNovoItemImplantacao({ ...novoItemImplantacao, item: s.descricao, valor: s.valor != null ? formatCurrencyBR(s.valor) : novoItemImplantacao.valor });
                              setItemDropdownImplantacao(false);
                            }}
                          >
                            <span>{s.descricao}</span>
                            {s.valor != null && <span className="text-gray-400 shrink-0">{fmtMoney(s.valor)}</span>}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <div className="w-10 shrink-0">
                    <label htmlFor="propostas-qtd-2" className={labelCls}>Qtd</label>
                    <input id="propostas-qtd-2"
                      className={inputCls + " text-right px-1"}
                      type="text"
                      inputMode="numeric"
                      value={novoItemImplantacao.qtd}
                      onChange={(e) => setNovoItemImplantacao({ ...novoItemImplantacao, qtd: e.target.value })}
                    />
                  </div>
                  <div className="w-28 shrink-0">
                    <label htmlFor="propostas-valor-2" className={labelCls}>Valor</label>
                    <div className="relative">
                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-gray-400 pointer-events-none">R$</span>
                      <input id="propostas-valor-2"
                        className={inputCls + " text-right pl-7"}
                        type="text"
                        inputMode="numeric"
                        placeholder="0,00"
                        value={novoItemImplantacao.valor}
                        onChange={(e) => setNovoItemImplantacao({ ...novoItemImplantacao, valor: maskCurrencyInput(e.target.value) })}
                      />
                    </div>
                  </div>
                  <div className="w-28 shrink-0">
                    <label htmlFor="propostas-desconto-2" className={labelCls}>Desconto</label>
                    <div className="relative">
                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-gray-400 pointer-events-none">R$</span>
                      <input id="propostas-desconto-2"
                        className={inputCls + " text-right pl-7"}
                        type="text"
                        inputMode="numeric"
                        placeholder="0,00"
                        value={novoItemImplantacao.desconto}
                        onChange={(e) => setNovoItemImplantacao({ ...novoItemImplantacao, desconto: maskCurrencyInput(e.target.value) })}
                      />
                    </div>
                  </div>
                  <button
                    className={btnSecondaryCls + " text-xs py-1.5 px-3 shrink-0"}
                    onClick={() => confirmarNovoItem("implantacao")}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Incluir
                  </button>
                </div>
                <div className={tableCardCls}>
                  <table className="w-full">
                    <thead className="bg-gray-50 dark:bg-gray-700/50">
                      <tr>
                        <th className={thCls}>Item</th>
                        <th className={thCls + " text-right"}>Qtd</th>
                        <th className={thCls + " text-right"}>Valor</th>
                        <th className={thCls + " text-right"}>Desconto</th>
                        <th className={thCls + " text-right"}>Total</th>
                        <th className={thAcoesCls}>Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                      {itensImplantacao.length === 0 && (
                        <tr>
                          <td colSpan={6} className={tdCls + " text-center py-4"}>Nenhum item incluído.</td>
                        </tr>
                      )}
                      {itensImplantacao.map((item, i) => (
                        <tr key={i} className={trRowCls}>
                          <td className={tdCls}>{item.item}</td>
                          <td className={tdCls + " text-right"}>{item.qtd}</td>
                          <td className={tdCls + " text-right"}>{fmtMoney(item.valor)}</td>
                          <td className={tdCls + " text-right"}>{fmtMoney(item.desconto)}</td>
                          <td className={tdCls + " text-right font-medium"}>{fmtMoney(totalLinha(item))}</td>
                          <td className={tdAcoesCls}>
                            <div className="flex items-center justify-center">
                              <button className={iconBtnDangerCls} onClick={() => removerItem("implantacao", i)} title="Remover">
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 text-sm">
                <span className="text-gray-500 dark:text-gray-400">Total:</span>
                <span className="text-lg font-bold text-gray-800 dark:text-white">
                  {fmtMoney(totalFinal)}
                </span>
              </div>

              <div>
                <label htmlFor="propostas-observacoes" className={labelCls}>Observações</label>
                <textarea id="propostas-observacoes"
                  className={textareaCls}
                  placeholder="Observações da proposta..."
                  value={observacoes}
                  onChange={(e) => setObservacoes(e.target.value)}
                />
              </div>
            </div>

            <div className={modalFooterCls}>
              <button className={btnSecondaryCls} onClick={() => setShowModal(false)}>
                Cancelar
              </button>
              {(editingId ? pode.canEdit : pode.canCreate) && <button className={btnPrimaryCls} onClick={handleSave} disabled={salvandoProposta}>
                {salvandoProposta ? <Loader2 size={15} className="animate-spin" /> : null}
                Gravar
              </button>}
            </div>
          </div>
        </Janela>
      )}

      {rejeitarModal && (
        <Janela aoFechar={() => setRejeitarModal(null)} className={modalOverlayCls}>
          <div className={modalBoxCls}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>Marcar como Rejeitada</h2>
              <button aria-label="Fechar"
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                onClick={() => setRejeitarModal(null)}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label htmlFor="propostas-motivo-da-rejeicao" className={labelCls}>Motivo da Rejeição</label>
                <textarea id="propostas-motivo-da-rejeicao"
                  className={textareaCls}
                  placeholder="Explique o motivo da rejeição..."
                  value={rejeitarModal.motivo}
                  onChange={(e) => setRejeitarModal({ ...rejeitarModal, motivo: e.target.value })}
                />
              </div>
            </div>
            <div className={modalFooterCls}>
              <button className={btnSecondaryCls} onClick={() => setRejeitarModal(null)}>
                Cancelar
              </button>
              {pode.canEdit && <button className={btnPrimaryCls} onClick={confirmarRejeicao} disabled={salvandoRejeicao}>
                {salvandoRejeicao ? <Loader2 size={15} className="animate-spin" /> : null}
                Confirmar
              </button>}
            </div>
          </div>
        </Janela>
      )}

      {previewModal.open && (
        <Janela aoFechar={() => setPreviewModal({ open: false, html: "" })} className="fixed inset-0 bg-black/50 z-janela flex items-center justify-center px-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-4xl flex flex-col" style={{ height: "90vh" }}>
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-gray-700 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-brand-100 dark:bg-brand-900/30 flex items-center justify-center text-brand-600">
                  <FileText size={18} />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-gray-800 dark:text-white">Prévia da Proposta</h2>
                </div>
              </div>
              <button aria-label="Fechar" onClick={() => setPreviewModal({ open: false, html: "" })} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
                <X size={20} />
              </button>
            </div>
            <div className="flex-1 overflow-hidden bg-gray-100 dark:bg-gray-900">
              <iframe
                ref={previewIframeRef}
                srcDoc={htmlSeguro(previewModal.html)}
                className="w-full h-full border-0"
                title="Prévia da proposta"
              />
            </div>
            <div className="flex items-center justify-between px-6 py-4 border-t border-gray-100 dark:border-gray-700 shrink-0">
              <p className="text-xs text-gray-400">Clique em "Imprimir" para imprimir ou salvar como PDF</p>
              <div className="flex gap-2">
                <button onClick={() => setPreviewModal({ open: false, html: "" })} className="px-4 py-2 text-sm text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 border border-gray-200 dark:border-gray-600 rounded-xl">
                  Fechar
                </button>
                <button onClick={handleImprimirDaPrevia} className="flex items-center gap-2 px-4 py-2 text-sm bg-brand-600 hover:bg-brand-700 text-white rounded-xl font-medium">
                  <Printer size={15} /> Imprimir / Salvar PDF
                </button>
              </div>
            </div>
          </div>
        </Janela>
      )}

      <ConfirmDialog
        open={dialog.open}
        title={dialog.title}
        message={dialog.message}
        confirmLabel={dialog.confirmLabel}
        variant={dialog.variant}
        onConfirm={dialog.onConfirm}
        onCancel={closeDialog}
      />

      {toast && <Toast type={toast.type} msg={toast.msg} />}
    </div>
  );
}
