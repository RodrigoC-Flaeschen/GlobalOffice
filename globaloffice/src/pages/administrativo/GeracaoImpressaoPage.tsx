/*
 * GeracaoImpressaoPage — Geração e impressão de documentos
 * Seleciona template, preenche campos, substitui variáveis e abre pré-visualização em modal.
 */

import React, { useState, useEffect, useCallback, useRef } from "react";
import { api } from "../../services/api";
import { useToast } from "../../hooks/useToast";
import { Toast } from "../../components/common/Toast";
import {
  inputCls, labelCls, selectCls,
  btnPrimaryCls, btnSecondaryCls, iconBtnCls,
  modalHeaderCls, modalTitleCls, modalFooterCls,
} from "../../styles/form";
import { X, Loader2, Printer, Save, Eraser } from "lucide-react";
import { htmlSeguro } from "../../utils/htmlSeguro";
import { Janela } from "../../components/ui/Janela";

interface FolhaConfig {
  marcaDagua?: string | null;
  marcaDaguaImg?: string | null;
  cabecalho?: string | null;
  cabecalhoImg?: string | null;
  rodape?: string | null;
  rodapeImg?: string | null;
}

interface Template {
  id: number;
  titulo: string;
  conteudo: string;
  configuracaoFolhaId?: number | null;
  // campos legados (templates antigos)
  marcaDagua?: string | null;
  marcaDaguaImg?: string | null;
  cabecalho?: string | null;
  cabecalhoImg?: string | null;
  rodape?: string | null;
  rodapeImg?: string | null;
}

interface Pessoa {
  id: number;
  nome: string;
  cpfCnpj?: string;
}

interface FormState {
  clienteId: number | null;
  cliente: string;
  processo: string;
  boleto: string;
  templateId: string;
}

const emptyForm: FormState = {
  clienteId: null,
  cliente: "",
  processo: "",
  boleto: "",
  templateId: "",
};

function montarHtml(_titulo: string, conteudo: string, campos: FormState, template?: Template, folha?: FolhaConfig | null): string {
  const cfg = folha ?? template;
  const marcaDagua = cfg?.marcaDagua ?? "";
  const marcaDaguaImg = cfg?.marcaDaguaImg ?? "";
  const cabecalho = cfg?.cabecalho ?? "";
  const cabecalhoImg = cfg?.cabecalhoImg ?? "";
  const rodape = cfg?.rodape ?? "";
  const rodapeImg = cfg?.rodapeImg ?? "";
  const temCabecalho = cabecalho || cabecalhoImg;
  const temRodape = rodape || rodapeImg;
  const temMarca = marcaDagua || marcaDaguaImg;
  const now = new Date();
  const data = now.toLocaleDateString("pt-BR");
  const hora = now.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  const mesAno = now.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });

  const corpo = conteudo
    .replace(/\{DATA\}/g, data)
    .replace(/\{HORA\}/g, hora)
    .replace(/\{MES_ANO\}/g, mesAno)
    .replace(/\{NOME_CLIENTE\}/g, campos.cliente)
    .replace(/\{NUMERO_PROCESSO\}/g, campos.processo)
    .replace(/\{CPF_CNPJ\}/g, "")
    .replace(/\{ENDERECO\}/g, "")
    .replace(/\{CIDADE\}/g, "")
    .replace(/\{UF\}/g, "")
    .replace(/\{EMAIL\}/g, "")
    .replace(/\{TELEFONE\}/g, "")
    .replace(/\{OBJETO_ACAO\}/g, "")
    .replace(/\{TIPO_ACAO\}/g, "")
    .replace(/\{DATA_AJUIZAMENTO\}/g, "")
    .replace(/\{VALOR_TOTAL\}/g, "")
    .replace(/\{VALOR_POR_EXTENSO\}/g, "");

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <title></title>
  <style>
    @page { size: A4 portrait; margin: 0; }
    * { box-sizing: border-box; }
    body { font-family: Arial, sans-serif; font-size: 12pt; margin: 2cm; color: #000; background: #fff; position: relative;
      ${temCabecalho ? "margin-top: 3.5cm;" : ""}
      ${temRodape ? "margin-bottom: 3.5cm;" : ""}
    }
    ${temMarca ? `
    .marca-dagua {
      position: fixed;
      top: 50%; left: 50%;
      transform: translate(-50%, -50%);
      pointer-events: none; z-index: 0; user-select: none;
      opacity: 0.08;
      display: flex; flex-direction: column;
      align-items: center; justify-content: center;
      text-align: center;
    }
    .marca-dagua span { font-size: 18em; color: #000; white-space: nowrap; display: block; }
    .marca-dagua img { max-width: 90vw; max-height: 90vh; object-fit: contain; display: block; }
    ` : ""}
    ${temCabecalho ? `
    .cabecalho {
      position: fixed; top: 0; left: 0; right: 0;
      height: 2.8cm; padding: 0.3cm 2cm;
      border-bottom: 1px solid #ccc;
      font-size: 9pt; color: #555;
      display: flex; align-items: center; justify-content: flex-start; gap: 12px;
      text-align: left;
      background: #fff;
    }
    .cabecalho img { max-height: 2.2cm; object-fit: contain; }
    .cabecalho span { white-space: pre-wrap; }
    ` : ""}
    ${temRodape ? `
    .rodape {
      position: fixed; bottom: 0; left: 0; right: 0;
      height: 2.8cm; padding: 0.3cm 2cm;
      border-top: 1px solid #ccc;
      font-size: 9pt; color: #555;
      display: flex; align-items: center; justify-content: flex-start; gap: 12px;
      text-align: left;
      background: #fff;
    }
    .rodape img { max-height: 2.2cm; object-fit: contain; }
    .rodape span { white-space: pre-wrap; }
    ` : ""}
    @media print {
      body { margin: 2cm; ${temCabecalho ? "margin-top: 3.5cm;" : ""} ${temRodape ? "margin-bottom: 3.5cm;" : ""} }
    }
  </style>
</head>
<body>
  ${temMarca ? `<div class="marca-dagua">${marcaDaguaImg ? `<img src="${marcaDaguaImg}" alt="" />` : ""}${marcaDagua ? `<span>${marcaDagua}</span>` : ""}</div>` : ""}
  ${temCabecalho ? `<div class="cabecalho">${cabecalhoImg ? `<img src="${cabecalhoImg}" alt="" />` : ""}${cabecalho ? `<span>${cabecalho}</span>` : ""}</div>` : ""}
  ${temRodape ? `<div class="rodape">${rodapeImg ? `<img src="${rodapeImg}" alt="" />` : ""}${rodape ? `<span>${rodape}</span>` : ""}</div>` : ""}
  ${corpo}
</body>
</html>`;
}

interface SimpleFieldProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}

const SimpleField: React.FC<SimpleFieldProps> = ({ label, value, onChange, placeholder }) => (
  <div className="max-w-[480px]">
    <label className={labelCls}>{label}</label>
    <div className="relative">
      <input
        className={`${inputCls} ${value ? "pr-8" : ""}`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-600"
          title="Limpar"
        >
          <X size={12} />
        </button>
      )}
    </div>
  </div>
);

export default function GeracaoImpressaoPage() {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [folhas, setFolhas] = useState<(FolhaConfig & { id: number })[]>([]);
  const [loading, setLoading] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [sugestoes, setSugestoes] = useState<Pessoa[]>([]);
  const [dropdownAberto, setDropdownAberto] = useState(false);
  const [preview, setPreview] = useState<{ open: boolean; html: string; titulo: string }>({
    open: false, html: "", titulo: "",
  });
  const clienteRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const { toast, showToast } = useToast();

  useEffect(() => {
    setLoading(true);
    Promise.all([
      api.get("/v1/administrativo/documentos/templates"),
      api.get("/v1/administrativo/documentos/folhas"),
    ])
      .then(([tRes, fRes]) => {
        setTemplates(Array.isArray(tRes.data) ? tRes.data : (tRes.data?.data ?? []));
        setFolhas(Array.isArray(fRes.data) ? fRes.data : (fRes.data?.data ?? []));
      })
      .catch(() => showToast("error", "Erro ao carregar dados"))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const fechar = (e: MouseEvent) => {
      if (clienteRef.current && !clienteRef.current.contains(e.target as Node)) {
        setDropdownAberto(false);
      }
    };
    document.addEventListener("mousedown", fechar);
    return () => document.removeEventListener("mousedown", fechar);
  }, []);

  const setF = (k: keyof FormState, v: string | number | null) =>
    setForm((p) => ({ ...p, [k]: v }));

  const handleClienteChange = async (valor: string) => {
    setF("cliente", valor);
    setF("clienteId", null);
    if (valor.length >= 2) {
      try {
        const r = await api.get(`/v1/pessoas?nome=${encodeURIComponent(valor)}&limit=10&tipoCliente=true`);
        const lista: Pessoa[] = Array.isArray(r.data)
          ? r.data
          : (r.data?.data?.data ?? r.data?.data ?? []);
        setSugestoes(lista);
        setDropdownAberto(lista.length > 0);
      } catch {
        setSugestoes([]);
        setDropdownAberto(false);
      }
    } else {
      setSugestoes([]);
      setDropdownAberto(false);
    }
  };

  const selecionarCliente = (p: Pessoa) => {
    setForm((prev) => ({ ...prev, cliente: p.nome, clienteId: p.id }));
    setSugestoes([]);
    setDropdownAberto(false);
  };

  const handleLimpar = () => {
    setForm(emptyForm);
    setSugestoes([]);
    setDropdownAberto(false);
  };

  const handleGerar = useCallback(() => {
    if (!form.templateId) {
      showToast("error", "Selecione um documento padronizado");
      return;
    }
    const template = templates.find((t) => String(t.id) === form.templateId);
    if (!template) {
      showToast("error", "Template não encontrado");
      return;
    }
    const folha = template.configuracaoFolhaId
      ? (folhas.find((f) => f.id === template.configuracaoFolhaId) ?? null)
      : null;
    const html = montarHtml(template.titulo, template.conteudo, form, template, folha);
    setPreview({ open: true, html, titulo: template.titulo });
  }, [form, templates, showToast]);

  const handleImprimir = () => {
    iframeRef.current?.contentWindow?.print();
  };

  const handleSalvar = async () => {
    if (!preview.open) return;
    setSalvando(true);
    try {
      const hoje = new Date().toISOString().slice(0, 10);
      await api.post("/v1/administrativo/documentos/registrados", {
        titulo: preview.titulo,
        clienteNome: form.cliente || null,
        processo: form.processo || null,
        conteudo: preview.html,
        dataGeracao: hoje,
        templateId: form.templateId ? Number(form.templateId) : null,
      });
      showToast("success", "Documento salvo em Documentos Registrados!");
    } catch {
      showToast("error", "Erro ao salvar documento");
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-semibold text-gray-800 dark:text-white">Geração e Impressão de Documentos</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">Selecione um template e preencha os filtros para gerar o documento</p>
        </div>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 p-6 space-y-4">
        <h2 className="text-sm font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wide">
          Filtros para geração do documento
        </h2>

        <div className="space-y-4">
          {/* Campo Cliente com autocomplete */}
          <div className="max-w-[480px]" ref={clienteRef}>
            <label className={labelCls}>Cliente</label>
            <div className="relative">
              <input
                className={`${inputCls} ${form.cliente ? "pr-8" : ""}`}
                value={form.cliente}
                onChange={(e) => handleClienteChange(e.target.value)}
                placeholder="Digite o nome do cliente..."
                autoComplete="off"
              />
              {form.cliente && (
                <button
                  type="button"
                  onClick={() => { setF("cliente", ""); setF("clienteId", null); setSugestoes([]); setDropdownAberto(false); }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-600"
                  title="Limpar"
                >
                  <X size={12} />
                </button>
              )}
              {dropdownAberto && sugestoes.length > 0 && (
                <ul className="absolute z-50 left-0 right-0 mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-xl shadow-lg max-h-52 overflow-y-auto">
                  {sugestoes.map((p) => (
                    <li
                      key={p.id}
                      onMouseDown={() => selecionarCliente(p)}
                      className="px-3 py-2 text-sm cursor-pointer hover:bg-brand-50 dark:hover:bg-brand-900/20 text-gray-700 dark:text-gray-200"
                    >
                      <span className="font-medium">{p.nome}</span>
                      {p.cpfCnpj && <span className="ml-2 text-xs text-gray-400">{p.cpfCnpj}</span>}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Campo Processo */}
          <SimpleField
            label="Processo"
            value={form.processo}
            onChange={(v) => setF("processo", v)}
            placeholder="Número do processo..."
          />

          {/* Campo Boleto */}
          <SimpleField
            label="Boleto"
            value={form.boleto}
            onChange={(v) => setF("boleto", v)}
            placeholder="Referência do boleto..."
          />

          {/* Separador antes do Documento */}
          <div className="pt-4 max-w-[480px]">
            <label className={labelCls}>Documento padronizado</label>
            {loading ? (
              <div className="flex items-center gap-2 text-xs text-gray-400 pt-1">
                <Loader2 size={12} className="animate-spin" /> Carregando...
              </div>
            ) : (
              <select
                className={selectCls}
                value={form.templateId}
                onChange={(e) => setF("templateId", e.target.value)}
              >
                <option value="">Selecione um template...</option>
                {templates.map((t) => (
                  <option key={t.id} value={String(t.id)}>{t.titulo}</option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* Botões de ação */}
        <div className="flex items-center gap-3 pt-2">
          <button type="button" onClick={handleLimpar} className={btnSecondaryCls}>
            <Eraser size={15} /> Apagar campos
          </button>
          <button type="button" onClick={handleGerar} className={btnPrimaryCls}>
            <Printer size={15} /> Gerar documento
          </button>
        </div>
      </div>

      {/* Modal de pré-visualização — mesma estrutura do Editor de Documentos */}
      {preview.open && (
        <Janela aoFechar={() => setPreview((p) => ({ ...p, open: false }))} className="fixed inset-0 z-[999999] flex items-stretch justify-center bg-black/50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl w-full max-w-[1400px] shadow-xl flex flex-col" style={{ height: "calc(100vh - 32px)" }}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>Pré-visualização — {preview.titulo}</h2>
              <button aria-label="Fechar" onClick={() => setPreview((p) => ({ ...p, open: false }))} className={iconBtnCls}>
                <X size={18} />
              </button>
            </div>

            {/* Área de pré-visualização — ocupa 100% */}
            <div className="flex-1 min-h-0 bg-gray-300 dark:bg-gray-900 p-6">
              <iframe
                ref={iframeRef}
                srcDoc={htmlSeguro(preview.html)}
                title="Pré-visualização do documento"
                className="bg-white w-full h-full block shadow-lg"
                sandbox="allow-same-origin allow-modals"
              />
            </div>

            <div className={modalFooterCls}>
              <button onClick={() => setPreview((p) => ({ ...p, open: false }))} className={btnSecondaryCls}>
                Fechar
              </button>
              <button onClick={handleSalvar} disabled={salvando} className={btnSecondaryCls}>
                {salvando ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
                {salvando ? "Gravando..." : "Gravar"}
              </button>
              <button onClick={handleImprimir} className={btnPrimaryCls}>
                <Printer size={15} /> Imprimir
              </button>
            </div>
          </div>
        </Janela>
      )}
    </div>
  );
}
