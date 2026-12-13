/*
 * Arquivos enviados (documentos e anexos) só saem pela API com login. Como o navegador
 * não manda o login num link comum, o arquivo é baixado pela API e aberto/baixado aqui.
 */
import { api } from "../services/api";

export type ModoArquivo = "abrir" | "baixar";

function entregar(url: string, nome: string | undefined, modo: ModoArquivo) {
  if (modo === "abrir") {
    window.open(url, "_blank", "noopener");
  } else {
    const a = document.createElement("a");
    a.href = url;
    a.download = nome || "arquivo";
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Baixa um arquivo de uma rota da API (ex.: "/v1/administrativo/tarefas-documentos/5/arquivo"). */
export async function abrirArquivoDaApi(caminho: string, nome: string | undefined, modo: ModoArquivo) {
  const r = await api.get(caminho, { responseType: "blob" });
  entregar(URL.createObjectURL(r.data as Blob), nome, modo);
}

/** Documento de tarefa: arquivo ainda não enviado (na tela) ou já salvo no servidor. */
export async function abrirDocumentoTarefa(
  d: { id: number; arquivo?: File | null; arquivoNome?: string },
  modo: ModoArquivo,
) {
  if (d.arquivo) {
    entregar(URL.createObjectURL(d.arquivo), d.arquivoNome, modo);
    return;
  }
  await abrirArquivoDaApi(`/v1/administrativo/tarefas-documentos/${d.id}/arquivo`, d.arquivoNome, modo);
}
