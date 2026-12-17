/*
 * Janela de uma jurisprudência: inclusão e alteração (Registro) ou só leitura (Pesquisa).
 * As listas (ramo do direito, classe, órgão julgador, relator) vêm das Tabelas do sistema.
 */
import { useState } from "react";
import { FileText, Trash2, X } from "lucide-react";
import {
  labelCls, inputCls, textareaCls, iconBtnCls, formAlertCls,
  modalOverlayCls, modalBoxCls, modalHeaderCls, modalTitleCls, modalFooterCls, fmtDate,
} from "../../../styles/form";
import { api, getErrorMessage } from "../../../services/api";
import { Janela } from "../../../components/ui/Janela";
import { Botao } from "../../../components/ui/Botao";
import { MensagemCampo } from "../../../components/ui/MensagemCampo";
import { useErrosCampos } from "../../../hooks/useErrosCampos";
import { SelectTabela } from "../../../components/juridico/SelectTabela";
import { abrirArquivoDaApi } from "../../../utils/arquivoProtegido";
import { usePermission } from "../../../hooks/usePermission";
import { DateInput } from "../../../components/ui/DateInput";

export const BASE_JURISPRUDENCIAS = "/v1/juridico/jurisprudencias";

export interface Jurisprudencia {
  id: number;
  ramoDireitoId: number | null;
  ramoDireito: string | null;
  classeProcessoId: number | null;
  classeProcesso: string | null;
  orgaoJulgadorId: number | null;
  orgaoJulgador: string | null;
  relatorId: number | null;
  relator: string | null;
  dataJulgamento: string | null;
  dataPublicacao: string | null;
  publicacao: string | null;
  ementa: string;
  decisao: string | null;
  acordaoNome: string | null;
}

/** As quatro listas da jurisprudência: campo, rótulo, tipo da tabela e nome do item. */
export const LISTAS = [
  ["ramoDireitoId", "Ramo do direito", "ramos-direito", "ramo do direito"],
  ["classeProcessoId", "Classe do processo", "classe-processos", "classe do processo"],
  ["orgaoJulgadorId", "Órgão julgador", "orgao-julgador", "órgão julgador"],
  ["relatorId", "Relator", "relatores", "relator"],
] as const;
type CampoLista = (typeof LISTAS)[number][0];

interface Props {
  /** null: nova jurisprudência. */
  jurisprudencia: Jurisprudencia | null;
  somenteLeitura?: boolean;
  aoFechar: () => void;
  aoGravar?: (mensagem: string) => void;
}

export function JanelaJurisprudencia({ jurisprudencia: j, somenteLeitura, aoFechar, aoGravar }: Props) {
  const pode = usePermission("jurisprudencias-registro");
  const campos = useErrosCampos();
  const [form, setForm] = useState({
    ramoDireitoId: j?.ramoDireitoId ?? null,
    classeProcessoId: j?.classeProcessoId ?? null,
    orgaoJulgadorId: j?.orgaoJulgadorId ?? null,
    relatorId: j?.relatorId ?? null,
    dataJulgamento: j?.dataJulgamento ?? "",
    dataPublicacao: j?.dataPublicacao ?? "",
    publicacao: j?.publicacao ?? "",
    ementa: j?.ementa ?? "",
    decisao: j?.decisao ?? "",
  });
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [acordao, setAcordao] = useState(j?.acordaoNome ?? null);
  const [gravando, setGravando] = useState(false);
  const [erro, setErro] = useState("");
  const mudar = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  const abrirAcordao = () =>
    j && abrirArquivoDaApi(`${BASE_JURISPRUDENCIAS}/${j.id}/acordao`, acordao ?? undefined, "abrir").catch((err) => setErro(getErrorMessage(err)));

  const removerAcordao = async () => {
    if (!j) return;
    try {
      await api.delete(`${BASE_JURISPRUDENCIAS}/${j.id}/acordao`);
      setAcordao(null);
    } catch (err) {
      setErro(getErrorMessage(err));
    }
  };

  const gravar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!campos.validar({ ementa: !form.ementa.trim() && "Informe a ementa." })) return;
    setGravando(true);
    setErro("");
    const corpo = {
      ...form,
      dataJulgamento: form.dataJulgamento || null,
      dataPublicacao: form.dataPublicacao || null,
      publicacao: form.publicacao.trim() || null,
      ementa: form.ementa.trim(),
      decisao: form.decisao.trim() || null,
    };
    try {
      const r = j ? await api.put(`${BASE_JURISPRUDENCIAS}/${j.id}`, corpo) : await api.post(BASE_JURISPRUDENCIAS, corpo);
      const salva = (r.data?.data ?? r.data) as Jurisprudencia;
      let aviso = "";
      if (arquivo) {
        const fd = new FormData();
        fd.append("arquivo", arquivo);
        await api.post(`${BASE_JURISPRUDENCIAS}/${salva.id}/acordao`, fd, { headers: { "Content-Type": "multipart/form-data" } })
          .catch((err) => { aviso = `, mas o acórdão não foi anexado (${getErrorMessage(err)})`; });
      }
      aoGravar?.(`Jurisprudência ${j ? "alterada" : "registrada"}${aviso}.`);
    } catch (err) {
      setErro(getErrorMessage(err));
    } finally {
      setGravando(false);
    }
  };

  const titulo = somenteLeitura ? "Registro de jurisprudência" : j ? "Alteração de jurisprudência" : "Nova jurisprudência";

  if (somenteLeitura && j) {
    const linhas: [string, string | null][] = [
      ["Ramo do direito", j.ramoDireito],
      ["Classe do processo", j.classeProcesso],
      ["Órgão julgador", j.orgaoJulgador],
      ["Relator", j.relator],
      ["Julgamento", j.dataJulgamento ? fmtDate(j.dataJulgamento) : null],
      ["Publicação", [j.dataPublicacao ? fmtDate(j.dataPublicacao) : null, j.publicacao].filter(Boolean).join(" · ") || null],
      ["Ementa", j.ementa],
      ["Decisão", j.decisao],
    ];
    return (
      <Janela aoFechar={aoFechar} className={modalOverlayCls}>
        <div className={`${modalBoxCls} my-auto max-w-3xl`}>
          <div className={modalHeaderCls}>
            <h2 className={modalTitleCls}>{titulo}</h2>
            <button type="button" aria-label="Fechar" onClick={aoFechar} className={iconBtnCls}><X size={18} /></button>
          </div>
          <dl className="p-6 grid grid-cols-[9rem_1fr] gap-x-4 gap-y-1.5 text-sm">
            {linhas.map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-gray-500 dark:text-gray-400">{k}</dt>
                <dd className="text-gray-800 dark:text-gray-100 whitespace-pre-wrap">{v || "—"}</dd>
              </div>
            ))}
            {acordao && (
              <div className="contents">
                <dt className="text-gray-500 dark:text-gray-400">Acórdão</dt>
                <dd><Botao type="button" variante="discreto" icone={<FileText size={15} />} onClick={abrirAcordao}>{acordao}</Botao></dd>
              </div>
            )}
          </dl>
          {erro && <p className={`${formAlertCls} mx-6 mb-4`} role="alert">{erro}</p>}
          <div className={modalFooterCls}>
            <Botao type="button" variante="secundario" onClick={aoFechar}>Fechar</Botao>
          </div>
        </div>
      </Janela>
    );
  }

  return (
    <Janela aoFechar={aoFechar} className={modalOverlayCls}>
      <div className={`${modalBoxCls} my-auto max-w-3xl`}>
        <div className={modalHeaderCls}>
          <h2 className={modalTitleCls}>{titulo}</h2>
          <button type="button" aria-label="Fechar" onClick={aoFechar} className={iconBtnCls}><X size={18} /></button>
        </div>
        <form onSubmit={gravar} noValidate>
          <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {LISTAS.map(([k, rotulo, tipo, nomeItem]) => (
              <SelectTabela key={k} id={`jurisprudencia-${k}`} rotulo={rotulo} tipo={tipo} nomeItem={nomeItem}
                valor={form[k as CampoLista]} aoMudar={(v) => mudar(k as CampoLista, v)} />
            ))}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="jurisprudencia-dataJulgamento" className={labelCls}>Data do julgamento</label>
                <DateInput id="jurisprudencia-dataJulgamento" value={form.dataJulgamento} onChange={(e) => mudar("dataJulgamento", e.target.value)} className={inputCls} />
              </div>
              <div>
                <label htmlFor="jurisprudencia-dataPublicacao" className={labelCls}>Data da publicação</label>
                <DateInput id="jurisprudencia-dataPublicacao" value={form.dataPublicacao} onChange={(e) => mudar("dataPublicacao", e.target.value)} className={inputCls} />
              </div>
            </div>
            <div>
              <label htmlFor="jurisprudencia-publicacao" className={labelCls}>Publicação</label>
              <input id="jurisprudencia-publicacao" value={form.publicacao} maxLength={100} placeholder="Ex.: DJe 55/2026, p. 12" onChange={(e) => mudar("publicacao", e.target.value)} className={inputCls} />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="jurisprudencia-ementa" className={labelCls}>Ementa</label>
              <textarea id="jurisprudencia-ementa" rows={5} maxLength={20000} value={form.ementa}
                onChange={(e) => { campos.limpar("ementa"); mudar("ementa", e.target.value); }}
                {...campos.props("ementa")} className={campos.cls("ementa", textareaCls)} />
              <MensagemCampo campos={campos} nome="ementa" />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="jurisprudencia-decisao" className={labelCls}>Decisão</label>
              <textarea id="jurisprudencia-decisao" rows={2} maxLength={20000} value={form.decisao} onChange={(e) => mudar("decisao", e.target.value)} className={textareaCls} />
            </div>
            <div className="sm:col-span-2 flex flex-wrap items-end gap-3">
              {j && acordao && (
                <div className="flex items-center gap-1">
                  <Botao type="button" variante="discreto" icone={<FileText size={15} />} onClick={abrirAcordao}>{acordao}</Botao>
                  <button type="button" onClick={removerAcordao} className={iconBtnCls} title="Remover o acórdão" aria-label="Remover o acórdão"><Trash2 size={15} /></button>
                </div>
              )}
              <div className="flex-1 min-w-[16rem]">
                <label htmlFor="jurisprudencia-acordao" className={labelCls}>{acordao ? "Trocar o arquivo do acórdão" : "Arquivo do acórdão"}</label>
                <input id="jurisprudencia-acordao" type="file" accept=".pdf,.doc,.docx,.odt,.rtf,.txt" onChange={(e) => setArquivo(e.target.files?.[0] ?? null)} className="block w-full text-sm text-gray-600 dark:text-gray-300 file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-1.5 file:text-brand-700" />
              </div>
            </div>
            {erro && <p className={`${formAlertCls} sm:col-span-2`} role="alert">{erro}</p>}
          </div>
          <div className={modalFooterCls}>
            <Botao type="button" variante="secundario" onClick={aoFechar}>Cancelar</Botao>
            {(j ? pode.canEdit : pode.canCreate) && <Botao type="submit" carregando={gravando}>Gravar</Botao>}
          </div>
        </form>
      </div>
    </Janela>
  );
}
