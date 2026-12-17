/*
 * Registrar o ajuizamento da dívida: cria o processo (o credor como cliente e o devedor
 * como parte contrária) ou liga um processo que já está cadastrado.
 */
import { useState } from "react";
import { X } from "lucide-react";
import {
  iconBtnCls, inputCls, labelCls, selectCls, textareaCls, modalOverlayCls, modalBoxCls, modalHeaderCls, modalTitleCls,
  modalFooterCls, formAlertCls, radioCls, UF_ESTADOS,
} from "../../../styles/form";
import { api, getErrorMessage } from "../../../services/api";
import { Janela } from "../../../components/ui/Janela";
import { Botao } from "../../../components/ui/Botao";
import { MensagemCampo } from "../../../components/ui/MensagemCampo";
import { useErrosCampos } from "../../../hooks/useErrosCampos";
import { CampoBusca, type OpcaoBusca } from "../../../components/juridico/CampoBusca";
import { SelectTabela } from "../../../components/juridico/SelectTabela";
import { EscolherProcesso } from "../../../components/juridico/EscolherProcesso";
import { carregarProcessoEscolhido, type ProcessoEscolhido } from "../../../components/juridico/processoEscolhido";
import { buscarAdvogados, buscarForos, hojeIso, mascaraValor, valorParaServidor, valorParaTela } from "../processos/processos";
import { BASE_DEVEDORES, type Devedor } from "./devedores";
import { DateInput } from "../../../components/ui/DateInput";

interface Props {
  devedor: Devedor;
  aoFechar: () => void;
  aoGravar: (mensagem: string) => void;
}

export function JanelaAjuizamento({ devedor, aoFechar, aoGravar }: Props) {
  const [modo, setModo] = useState<"novo" | "existente">("novo");
  const [processo, setProcesso] = useState<ProcessoEscolhido | null>(null);
  const [foro, setForo] = useState<OpcaoBusca | null>(null);
  const [advogado, setAdvogado] = useState<OpcaoBusca | null>(null);
  const [form, setForm] = useState({
    numero: "",
    acaoId: null as number | null,
    uf: devedor.uf ?? "",
    grupoId: devedor.grupoId,
    valorCausa: valorParaTela(devedor.dividaOriginal || null),
    dataAjuizamento: hojeIso(),
    objeto: `Cobrança da dívida de ${devedor.nome}${devedor.matricula ? ` (matrícula ${devedor.matricula})` : ""}.`,
  });
  const [gravando, setGravando] = useState(false);
  const [erro, setErro] = useState("");
  const campos = useErrosCampos();

  const gravar = async (e: React.FormEvent) => {
    e.preventDefault();
    campos.limparTodos();
    if (modo === "existente" && !processo) { campos.marcar("processo", "Escolha o processo."); return; }
    if (modo === "novo" && !form.numero.trim() && !foro) { campos.marcar("numero", "Informe o número do processo ou o foro."); return; }
    setGravando(true);
    setErro("");
    try {
      const corpo = modo === "existente"
        ? { processoId: processo!.id }
        : {
          numero: form.numero.trim() || null,
          foroId: foro ? Number(foro.id) : null,
          acaoId: form.acaoId,
          uf: form.uf || null,
          grupoId: form.grupoId,
          valorCausa: valorParaServidor(form.valorCausa),
          dataAjuizamento: form.dataAjuizamento || null,
          objeto: form.objeto.trim() || null,
          advogadoId: advogado ? Number(advogado.id) : null,
        };
      await api.post(`${BASE_DEVEDORES}/${devedor.id}/ajuizamento`, corpo);
      aoGravar(modo === "novo" ? "Processo cadastrado e ligado ao devedor." : "Processo ligado ao devedor.");
    } catch (err) {
      setErro(getErrorMessage(err));
    } finally {
      setGravando(false);
    }
  };

  return (
    <Janela aoFechar={aoFechar} className={modalOverlayCls}>
      <div className={`${modalBoxCls} my-auto max-w-3xl`}>
        <div className={modalHeaderCls}>
          <div>
            <h2 className={modalTitleCls}>Registrar ajuizamento do processo</h2>
            <p className="text-xs text-gray-500 dark:text-gray-400">{devedor.nome}{devedor.credor ? ` · credor ${devedor.credor}` : ""}</p>
          </div>
          <button type="button" aria-label="Fechar" onClick={aoFechar} className={iconBtnCls}><X size={18} /></button>
        </div>
        <form onSubmit={gravar} noValidate>
          <div className="p-6 space-y-4">
            <fieldset className="flex flex-wrap gap-4">
              <legend className={`${labelCls} mb-1`}>Processo</legend>
              <label className="flex items-center gap-1 text-sm cursor-pointer"><input type="radio" name="ajuizamento-modo" className={radioCls} checked={modo === "novo"} onChange={() => setModo("novo")} /> Cadastrar processo novo</label>
              <label className="flex items-center gap-1 text-sm cursor-pointer"><input type="radio" name="ajuizamento-modo" className={radioCls} checked={modo === "existente"} onChange={() => setModo("existente")} /> Ligar processo já cadastrado</label>
            </fieldset>
            {modo === "existente" ? (
              <div>
                <EscolherProcesso id="ajuizamento-processo" processo={processo} aoEscolher={(id) => {
                  campos.limpar("processo");
                  if (!id) { setProcesso(null); return; }
                  carregarProcessoEscolhido(id).then(setProcesso).catch(() => setProcesso(null));
                }} />
                <MensagemCampo campos={campos} nome="processo" />
              </div>
            ) : (
              <>
                <p className="text-xs text-gray-500 dark:text-gray-400">O credor entra como parte cliente e o devedor como parte contrária. A pasta é numerada pela Pasta automática.</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="ajuizamento-numero" className={labelCls}>Nº do processo</label>
                    <input id="ajuizamento-numero" maxLength={50} value={form.numero} onChange={(e) => { campos.limpar("numero"); setForm({ ...form, numero: e.target.value }); }} {...campos.props("numero")} className={campos.cls("numero", inputCls)} />
                    <MensagemCampo campos={campos} nome="numero" />
                  </div>
                  <CampoBusca id="ajuizamento-foro" rotulo="Foro" valor={foro} aoEscolher={setForo} buscar={buscarForos} />
                  <SelectTabela id="ajuizamento-acao" rotulo="Ação" tipo="tipos-acao" nomeItem="ação" valor={form.acaoId} aoMudar={(v) => setForm({ ...form, acaoId: v })} />
                  <CampoBusca id="ajuizamento-advogado" rotulo="Advogado titular" valor={advogado} aoEscolher={setAdvogado} buscar={buscarAdvogados} />
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="ajuizamento-data" className={labelCls}>Ajuizamento</label>
                      <DateInput id="ajuizamento-data" value={form.dataAjuizamento} onChange={(e) => setForm({ ...form, dataAjuizamento: e.target.value })} className={inputCls} />
                    </div>
                    <div>
                      <label htmlFor="ajuizamento-uf" className={labelCls}>UF de origem</label>
                      <select id="ajuizamento-uf" value={form.uf} onChange={(e) => setForm({ ...form, uf: e.target.value })} className={selectCls}>
                        <option value="">—</option>
                        {UF_ESTADOS.map((u) => <option key={u} value={u}>{u}</option>)}
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="ajuizamento-valor" className={labelCls}>Valor da causa</label>
                      <input id="ajuizamento-valor" inputMode="decimal" value={form.valorCausa} onChange={(e) => setForm({ ...form, valorCausa: mascaraValor(e.target.value) })} className={inputCls} />
                    </div>
                    <SelectTabela id="ajuizamento-grupo" rotulo="Grupo" tipo="grupos-clientes" nomeItem="grupo" valor={form.grupoId} aoMudar={(v) => setForm({ ...form, grupoId: v })} />
                  </div>
                </div>
                <div>
                  <label htmlFor="ajuizamento-objeto" className={labelCls}>Objeto da ação</label>
                  <textarea id="ajuizamento-objeto" rows={2} value={form.objeto} onChange={(e) => setForm({ ...form, objeto: e.target.value })} className={textareaCls} />
                </div>
              </>
            )}
            {erro && <p className={formAlertCls} role="alert">{erro}</p>}
          </div>
          <div className={modalFooterCls}>
            <Botao type="button" variante="discreto" onClick={aoFechar}>Cancelar</Botao>
            <Botao type="submit" carregando={gravando}>Registrar</Botao>
          </div>
        </form>
      </div>
    </Janela>
  );
}
