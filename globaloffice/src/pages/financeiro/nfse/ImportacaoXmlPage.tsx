import { useRef, useState } from "react";
import { X, FileCheck2, Settings2, FileCode, Upload } from "lucide-react";
import { inputCls, labelCls, btnSecondaryCls } from "../../../styles/form";
import { useToast } from "../../../hooks/useToast";
import { Toast } from "../../../components/common/Toast";

const CAMPOS_RPS_NFSE = /rps|nfse|numero|serie|prestador|tomador|competencia|codigoverificacao|dataemissao|cnpj|inscricaomunicipal|razaosocial/i;
const CAMPOS_ITENS = /item|servico|discriminacao|aliquota|quantidade|codigoservico|valorservicos|descricao|cnae|issretido/i;
const CAMPOS_FATURA = /fatura|vencimento|parcela|valorliquido|valortotal|desconto|acrescimo|formapagamento/i;

const extrairCampos = (xml: Document): { rps: string[]; itens: string[]; fatura: string[] } => {
  const rps: string[] = [];
  const itens: string[] = [];
  const fatura: string[] = [];

  const elementos = Array.from(xml.getElementsByTagName("*"));
  for (const el of elementos) {
    if (el.children.length > 0) continue;
    const texto = el.textContent?.trim();
    if (!texto) continue;
    const linha = `${el.tagName}: ${texto}`;
    if (CAMPOS_ITENS.test(el.tagName)) itens.push(linha);
    else if (CAMPOS_FATURA.test(el.tagName)) fatura.push(linha);
    else if (CAMPOS_RPS_NFSE.test(el.tagName)) rps.push(linha);
    else rps.push(linha);
  }
  return { rps, itens, fatura };
};

export default function ImportacaoXmlPage() {
  const { toast, showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [nomeArquivo, setNomeArquivo] = useState("");
  const [dadosRps, setDadosRps] = useState("");
  const [dadosItens, setDadosItens] = useState("");
  const [dadosFatura, setDadosFatura] = useState("");

  const limparArquivo = () => {
    setNomeArquivo("");
    setDadosRps("");
    setDadosItens("");
    setDadosFatura("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const processarArquivo = (file: File) => {
    setNomeArquivo(file.name);
    file
      .text()
      .then((texto) => {
        const xml = new DOMParser().parseFromString(texto, "application/xml");
        if (xml.querySelector("parsererror")) {
          showToast("error", "Não foi possível ler o arquivo XML. Verifique se o arquivo é válido.");
          setDadosRps("");
          setDadosItens("");
          setDadosFatura("");
          return;
        }
        const { rps, itens, fatura } = extrairCampos(xml);
        setDadosRps(rps.join("\n") || "Nenhum dado de RPS/NFSe encontrado no XML.");
        setDadosItens(itens.join("\n") || "Nenhum item encontrado no XML.");
        setDadosFatura(fatura.join("\n") || "Nenhum dado de fatura encontrado no XML.");
      })
      .catch(() => showToast("error", "Não foi possível ler o arquivo selecionado."));
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processarArquivo(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file && file.name.toLowerCase().endsWith(".xml")) processarArquivo(file);
  };

  const exigirArquivo = (acao: () => void) => {
    if (!nomeArquivo) {
      showToast("error", "Selecione um arquivo XML primeiro.");
      return;
    }
    acao();
  };

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">Importação do XML da NFSe</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">Informações da importação</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className={btnSecondaryCls} onClick={() => exigirArquivo(() => showToast("success", "Funcionalidade em desenvolvimento"))}>
            <FileCheck2 size={15} /> Gerar DANFE pelo XML
          </button>
          <button className={btnSecondaryCls} onClick={() => exigirArquivo(() => showToast("success", "Funcionalidade em desenvolvimento"))}>
            <Settings2 size={15} /> Importar Configuração Fiscal do XML
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-4">
        <label htmlFor="importacao-xml-arquivo-xml" className={labelCls}>Arquivo XML</label>
        <input id="importacao-xml-arquivo-xml" ref={fileInputRef} type="file" accept=".xml" className="hidden" onChange={handleFileChange} />
        {nomeArquivo ? (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700/50 px-4 py-3">
            <div className="flex items-center gap-2 min-w-0">
              <FileCode size={18} className="text-brand-600 shrink-0" />
              <span className="text-sm font-medium text-gray-700 dark:text-gray-200 truncate">{nomeArquivo}</span>
            </div>
            <button className="text-gray-400 hover:text-gray-600 shrink-0" title="Remover arquivo" onClick={limparArquivo}>
              <X size={16} />
            </button>
          </div>
        ) : (
          <div
            className="border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-xl py-3 flex flex-row items-center justify-center gap-3 cursor-pointer hover:border-brand-400 hover:bg-brand-50 dark:hover:bg-brand-900/10 transition-colors"
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
          >
            <FileCode size={18} className="text-gray-400" />
            <p className="text-sm text-gray-500 dark:text-gray-400">Arraste o XML aqui ou clique para selecionar</p>
            <button
              type="button"
              className={btnSecondaryCls}
              onClick={(e) => {
                e.stopPropagation();
                fileInputRef.current?.click();
              }}
            >
              <Upload size={15} /> Escolher arquivo
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-4">
          <label htmlFor="importacao-xml-dados-do-rps-nfse" className={labelCls}>Dados do RPS / NFSe</label>
          <textarea id="importacao-xml-dados-do-rps-nfse" readOnly className={`${inputCls} h-72 resize-y font-mono text-xs`} value={dadosRps} />
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-4">
          <label htmlFor="importacao-xml-dados-dos-itens" className={labelCls}>Dados dos Itens</label>
          <textarea id="importacao-xml-dados-dos-itens" readOnly className={`${inputCls} h-72 resize-y font-mono text-xs`} value={dadosItens} />
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-4">
          <label htmlFor="importacao-xml-dados-da-fatura" className={labelCls}>Dados da Fatura</label>
          <textarea id="importacao-xml-dados-da-fatura" readOnly className={`${inputCls} h-72 resize-y font-mono text-xs`} value={dadosFatura} />
        </div>
      </div>
    </div>
  );
}
