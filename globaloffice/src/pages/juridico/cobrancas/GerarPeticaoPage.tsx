/*
 * Gerar petição (Jurídico › Cobranças/Execuções): editor de documentos — geração e
 * impressão. Escolhe o documento padronizado (modelos do Editor de Documentos) e o
 * devedor, processo, cliente e acordo; o servidor preenche o modelo. O texto pode ser
 * editado, assinado na tela, impresso e salvo em Documentos Registrados.
 * Aceita ?devedor=ID (vem do Cadastro de devedores).
 */
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import {
  AlignCenter, AlignJustify, AlignLeft, AlignRight, Bold, CalendarClock, Eraser, FileText, Italic, List, ListOrdered,
  PenLine, Printer, Save, Underline, Undo2,
} from "lucide-react";
import { labelCls, selectCls, iconBtnCls, formAlertCls, fmtDate } from "../../../styles/form";
import { api, getErrorMessage } from "../../../services/api";
import { Botao } from "../../../components/ui/Botao";
import { MensagemCampo } from "../../../components/ui/MensagemCampo";
import { useErrosCampos } from "../../../hooks/useErrosCampos";
import { useConfirmDialog } from "../../../hooks/useConfirmDialog";
import { ConfirmDialog } from "../../../components/common/ConfirmDialog";
import { CampoBusca, type OpcaoBusca } from "../../../components/juridico/CampoBusca";
import { EscolherProcesso } from "../../../components/juridico/EscolherProcesso";
import { carregarProcessoEscolhido, nomeProcesso, type ProcessoEscolhido } from "../../../components/juridico/processoEscolhido";
import { htmlSeguro, htmlSeguroTrecho } from "../../../utils/htmlSeguro";
import { montarFolha, type FolhaConfig } from "../../../utils/folhaImpressao";
import { buscarPessoas, dados, type Paginado } from "../processos/processos";
import { dinheiro } from "../financeiro/financeiro";
import { JanelaAssinatura } from "./JanelaAssinatura";
import { BASE_DEVEDORES, type DetalheDevedor, type Devedor } from "./devedores";
import { usePermission } from "../../../hooks/usePermission";

const BASE = "/v1/juridico/cobrancas/peticao";

interface Gerado {
  titulo: string;
  conteudo: string;
  cliente: string | null;
  processo: string | null;
  folha: FolhaConfig;
}

const buscarDevedores = async (termo: string): Promise<OpcaoBusca[]> => {
  const r = dados<Paginado<Devedor>>(await api.get(BASE_DEVEDORES, { params: { busca: termo, limit: 10 } }));
  return r.data.map((d) => ({ id: d.id, texto: d.nome, detalhe: [d.matricula, d.credor].filter(Boolean).join(" · ") || null }));
};

const FERRAMENTAS = [
  { cmd: "bold", rotulo: "Negrito", icone: Bold },
  { cmd: "italic", rotulo: "Itálico", icone: Italic },
  { cmd: "underline", rotulo: "Sublinhado", icone: Underline },
  { cmd: "insertUnorderedList", rotulo: "Lista", icone: List },
  { cmd: "insertOrderedList", rotulo: "Lista numerada", icone: ListOrdered },
  { cmd: "justifyLeft", rotulo: "Alinhar à esquerda", icone: AlignLeft },
  { cmd: "justifyCenter", rotulo: "Centralizar", icone: AlignCenter },
  { cmd: "justifyRight", rotulo: "Alinhar à direita", icone: AlignRight },
  { cmd: "justifyFull", rotulo: "Justificar", icone: AlignJustify },
  { cmd: "undo", rotulo: "Desfazer", icone: Undo2 },
] as const;

export default function GerarPeticaoPage() {
  const [params, setParams] = useSearchParams();
  const [modelos, setModelos] = useState<{ id: number; titulo: string }[] | null>(null);
  const [modeloId, setModeloId] = useState<number | null>(null);
  const [devedor, setDevedor] = useState<DetalheDevedor | null>(null);
  const [processo, setProcesso] = useState<ProcessoEscolhido | null>(null);
  const [cliente, setCliente] = useState<OpcaoBusca | null>(null);
  const [acordoId, setAcordoId] = useState<number | null>(null);
  const [gerado, setGerado] = useState<Gerado | null>(null);
  const [docId, setDocId] = useState<number | null>(null);
  const [alterado, setAlterado] = useState(false);
  const [gerando, setGerando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const pode = usePermission("gerar-peticao");
  const [assinar, setAssinar] = useState(false);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const campos = useErrosCampos();
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();
  const editor = useRef<HTMLDivElement>(null);
  const impressao = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    api.get(`${BASE}/modelos`).then((r) => setModelos(dados(r))).catch(() => setModelos([]));
  }, []);

  const escolherDevedor = async (id: number | null) => {
    setAcordoId(null);
    if (!id) { setDevedor(null); return; }
    try {
      const d = dados<DetalheDevedor>(await api.get(`${BASE_DEVEDORES}/${id}`));
      setDevedor(d);
      if (d.processoId) setProcesso(await carregarProcessoEscolhido(d.processoId));
      if (d.credorId && d.credor) setCliente({ id: d.credorId, texto: d.credor });
    } catch (err) {
      setErro(getErrorMessage(err));
    }
  };
  const devedorUrl = Number(params.get("devedor")) || null;
  useEffect(() => {
    if (devedorUrl) escolherDevedor(devedorUrl);
  }, [devedorUrl]);

  const apagarCampos = () => {
    setModeloId(null);
    setDevedor(null);
    setProcesso(null);
    setCliente(null);
    setAcordoId(null);
    setGerado(null);
    setDocId(null);
    setErro("");
    setAviso("");
    campos.limparTodos();
    setParams({}, { replace: true });
  };

  const gerar = () => {
    campos.limparTodos();
    if (!modeloId) { campos.marcar("modelo", "Escolha o documento padronizado."); return; }
    if (!gerado || !alterado) { preencher(); return; }
    askConfirm({
      title: "Gerar de novo", message: "Gerar de novo descarta as alterações feitas no texto.", confirmLabel: "Gerar", variant: "danger",
      onConfirm: () => { closeDialog(); preencher(); },
    });
  };
  const preencher = async () => {
    setGerando(true);
    setErro("");
    setAviso("");
    try {
      const g = dados<Gerado>(await api.post(`${BASE}/gerar`, {
        modeloId,
        devedorId: devedor?.id,
        processoId: processo?.id,
        clienteId: cliente ? Number(cliente.id) : undefined,
        acordoId: acordoId ?? undefined,
      }));
      setGerado(g);
      setDocId(null);
      setAlterado(false);
      const faltam = g.conteudo.match(/\{[A-Z_]+\}/g);
      if (faltam) setAviso(`Estas variáveis do modelo não têm dado para preencher: ${[...new Set(faltam)].join(", ")}.`);
    } catch (err) {
      setErro(getErrorMessage(err));
    } finally {
      setGerando(false);
    }
  };
  // O texto entra no editor uma vez por geração; depois é a pessoa quem edita.
  useEffect(() => {
    if (gerado && editor.current) editor.current.innerHTML = htmlSeguroTrecho(gerado.conteudo);
  }, [gerado]);

  const comando = (cmd: string, valor?: string) => {
    editor.current?.focus();
    document.execCommand(cmd, false, valor);
    setAlterado(true);
  };
  const dataHora = () =>
    comando("insertText", new Date().toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }));

  const assinarCom = (png: string) => {
    setAssinar(false);
    if (!editor.current) return;
    editor.current.insertAdjacentHTML("beforeend", `<p style="margin-top:24px"><img src="${png}" alt="Assinatura" style="height:80px" /></p>`);
    setAlterado(true);
    setAviso("Assinatura incluída no fim do documento. Salve para guardar.");
  };

  const salvar = async () => {
    if (!gerado || !editor.current) return;
    setSalvando(true);
    setErro("");
    try {
      const corpo = {
        titulo: gerado.titulo,
        conteudo: editor.current.innerHTML,
        cliente: gerado.cliente ?? undefined,
        processo: gerado.processo ?? undefined,
        modeloId: modeloId ?? undefined,
      };
      if (docId) await api.put(`${BASE}/${docId}`, corpo);
      else setDocId(dados<{ id: number }>(await api.post(BASE, corpo)).id);
      setAlterado(false);
      setAviso("Documento salvo em Documentos Registrados.");
    } catch (err) {
      setErro(getErrorMessage(err));
    } finally {
      setSalvando(false);
    }
  };

  const imprimir = () => {
    const f = impressao.current;
    if (!gerado || !editor.current || !f?.contentWindow) return;
    const doc = f.contentWindow.document;
    doc.open();
    doc.write(htmlSeguro(montarFolha(editor.current.innerHTML, gerado.folha)));
    doc.close();
    setTimeout(() => f.contentWindow?.print(), 300);
  };

  return (
    <div className="space-y-4">
      <ConfirmDialog open={dialog.open} title={dialog.title} message={dialog.message} confirmLabel={dialog.confirmLabel} variant={dialog.variant} onConfirm={dialog.onConfirm} onCancel={closeDialog} />
      {assinar && <JanelaAssinatura aoFechar={() => setAssinar(false)} aoConfirmar={assinarCom} />}
      <iframe ref={impressao} title="Impressão do documento" className="hidden" />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-800 dark:text-white">Gerar Petição</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">Editor de documentos: geração e impressão</p>
        </div>
        <div className="flex gap-2">
          <Botao variante="discreto" icone={<Eraser size={15} />} onClick={apagarCampos}>Apagar campos</Botao>
          <Botao icone={<FileText size={15} />} carregando={gerando} onClick={gerar}>Gerar documento</Botao>
        </div>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 p-4 space-y-3">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          <div>
            <label htmlFor="peticao-modelo" className={labelCls}>Documento padronizado</label>
            <select id="peticao-modelo" value={modeloId ?? ""} onChange={(e) => { campos.limpar("modelo"); setModeloId(e.target.value ? Number(e.target.value) : null); }}
              {...campos.props("modelo")} className={campos.cls("modelo", selectCls)}>
              <option value="">— Selecione —</option>
              {(modelos ?? []).map((m) => <option key={m.id} value={m.id}>{m.titulo}</option>)}
            </select>
            <MensagemCampo campos={campos} nome="modelo" />
            {modelos?.length === 0 && (
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">Nenhum modelo cadastrado. Os modelos ficam em Administrativo › Documentos › Editor de Documentos.</p>
            )}
          </div>
          <div>
            <CampoBusca id="peticao-devedor" rotulo="Devedor" valor={devedor ? { id: devedor.id, texto: devedor.nome } : null}
              aoEscolher={(o) => escolherDevedor(o ? Number(o.id) : null)} buscar={buscarDevedores} placeholder="Nome, matrícula ou credor..." />
            {devedor && (
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                Dívida original: {dinheiro(devedor.dividaOriginal)} em {devedor.parcelas} {devedor.parcelas === 1 ? "parcela" : "parcelas"}
              </p>
            )}
          </div>
          <EscolherProcesso id="peticao-processo" processo={processo} aoEscolher={(id) => {
            if (!id) { setProcesso(null); return; }
            carregarProcessoEscolhido(id).then(setProcesso).catch(() => setProcesso(null));
          }} />
          <CampoBusca id="peticao-cliente" rotulo="Cliente (credor)" valor={cliente} aoEscolher={setCliente} buscar={buscarPessoas} />
          <div>
            <label htmlFor="peticao-acordo" className={labelCls}>Acordo (boletos e parcelas)</label>
            <select id="peticao-acordo" value={acordoId ?? ""} onChange={(e) => setAcordoId(e.target.value ? Number(e.target.value) : null)} className={selectCls} disabled={!devedor?.acordos.length}>
              <option value="">{devedor?.acordos.length ? "— Nenhum —" : "Escolha um devedor com acordo"}</option>
              {(devedor?.acordos ?? []).map((a) => (
                <option key={a.id} value={a.id}>
                  {fmtDate(a.dataRegistro)} · {a.processoId ? (a.pasta ?? a.numero) : "extrajudicial"}{a.valorInicial ? ` · ${dinheiro(a.valorInicial)}` : ""}
                </option>
              ))}
            </select>
          </div>
        </div>
        {processo && <p className="text-xs text-gray-500 dark:text-gray-400">Processo escolhido: {nomeProcesso(processo)}</p>}
      </div>

      {erro && <div role="alert" className={formAlertCls}>{erro}</div>}
      {aviso && <p role="status" className="text-sm text-green-700 dark:text-green-400">{aviso}</p>}

      {gerado && (
        <section aria-label="Documento gerado" className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 dark:border-gray-700 px-3 py-2">
            <div role="toolbar" aria-label="Formatação" className="flex flex-wrap gap-0.5">
              {FERRAMENTAS.map(({ cmd, rotulo, icone: Icone }) => (
                <button key={cmd} type="button" className={iconBtnCls} title={rotulo} aria-label={rotulo} onMouseDown={(e) => e.preventDefault()} onClick={() => comando(cmd)}>
                  <Icone size={15} />
                </button>
              ))}
              <button type="button" className={iconBtnCls} title="Data e hora atual" aria-label="Data e hora atual" onMouseDown={(e) => e.preventDefault()} onClick={dataHora}>
                <CalendarClock size={15} />
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              <Botao variante="secundario" icone={<PenLine size={15} />} onClick={() => setAssinar(true)}>Assinar documento</Botao>
              <Botao variante="secundario" icone={<Printer size={15} />} onClick={imprimir}>Imprimir</Botao>
              {(docId ? pode.canEdit : pode.canCreate) && <Botao icone={<Save size={15} />} carregando={salvando} onClick={salvar}>{docId ? "Salvar alterações" : "Salvar documento"}</Botao>}

            </div>
          </div>
          <div
            ref={editor}
            role="textbox"
            aria-multiline="true"
            aria-label={`Texto do documento ${gerado.titulo}`}
            contentEditable
            suppressContentEditableWarning
            onInput={() => setAlterado(true)}
            className="min-h-[24rem] max-w-4xl mx-auto px-10 py-8 text-sm leading-relaxed text-gray-900 bg-white focus:outline-none [&_table]:my-2 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6"
          />
        </section>
      )}
    </div>
  );
}
