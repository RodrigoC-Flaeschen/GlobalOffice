/*
 * AjustesPontoPage — Controle de Ponto > Ajustes e Abonos (tela do gestor).
 * - Batidas aguardando autorização (quando a regra das Configurações pede autorização).
 * - Batidas de um usuário no período: incluir a que faltou, corrigir a hora ou excluir.
 * - Abonos: um turno do dia que conta como trabalhado (atestado, folga etc.).
 * Toda alteração guarda o motivo e quem fez. Rota: /administrativo/ponto/ajustes.
 */
import { useCallback, useEffect, useState } from "react";
import { Check, Pencil, Plus, Trash2, X } from "lucide-react";
import {
  iconBtnCls,
  inputCls,
  labelCls,
  modalBoxCls,
  modalFooterCls,
  modalHeaderCls,
  modalOverlayCls,
  modalTitleCls,
  sectionTitleCls,
  selectCls,
  tableCardCls,
  tdAcoesCls,
  tdCls,
  textareaCls,
  thAcoesCls,
  thCls,
  trRowCls,
} from "../../../styles/form";
import { api, getErrorMessage } from "../../../services/api";
import { useToast } from "../../../hooks/useToast";
import { useConfirmDialog } from "../../../hooks/useConfirmDialog";
import { usePermission } from "../../../hooks/usePermission";
import { useEstadoNaUrl } from "../../../hooks/useEstadoNaUrl";
import { Toast } from "../../../components/common/Toast";
import { ConfirmDialog } from "../../../components/common/ConfirmDialog";
import { DateInput } from "../../../components/ui/DateInput";
import { Botao } from "../../../components/ui/Botao";
import { Janela } from "../../../components/ui/Janela";
import { EsqueletoTabela } from "../../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../../components/ui/ErroCarregamento";
import { ListaVazia } from "../../../components/ui/ListaVazia";
import { cn } from "../../../utils";
import {
  SITUACOES,
  carregarUsuarios,
  corpo,
  dataBr,
  hojeIso,
  inicioDoMesIso,
  isoDeBrasilia,
  type Abono,
  type Batida,
  type Folha,
  type Usuario,
} from "./comum";

interface Pendente { id: number; userId: string; usuario: string; dataHora: string; motivo: string | null }

/** Janela aberta: incluir/alterar batida ou abonar turno. */
type Edicao =
  | { tipo: "batida"; batida: Batida | null; data: string; hora: string; motivo: string }
  | { tipo: "abono"; data: string; turno: number; tipoAbono: string; observacao: string };

const horaDeBrasilia = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

export default function AjustesPontoPage() {
  const pode = usePermission("ponto-ajustes");
  const { toast, showToast } = useToast();
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();
  const [userId, setUserId] = useEstadoNaUrl<string>("usuario", "");
  const [de, setDe] = useEstadoNaUrl<string>("de", inicioDoMesIso());
  const [ate, setAte] = useEstadoNaUrl<string>("ate", hojeIso());

  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [tiposAbono, setTiposAbono] = useState<string[]>([]);
  const [pendentes, setPendentes] = useState<Pendente[]>([]);
  const [batidas, setBatidas] = useState<Batida[]>([]);
  const [abonos, setAbonos] = useState<Abono[]>([]);
  const [carregando, setCarregando] = useState(false);
  const [erroCarga, setErroCarga] = useState(false);
  const [aviso, setAviso] = useState("");
  const [edicao, setEdicao] = useState<Edicao | null>(null);
  const [gravando, setGravando] = useState(false);
  const [erro, setErro] = useState("");

  useEffect(() => {
    carregarUsuarios().then(setUsuarios).catch(() => setUsuarios([]));
    api.get("/v1/tabelas/tipos-abono")
      .then((res) => setTiposAbono((corpo<{ descricao: string }[]>(res) ?? []).map((t) => t.descricao)))
      .catch(() => setTiposAbono([]));
  }, []);

  const carregarPendentes = useCallback(async () => {
    try {
      setPendentes(corpo<Pendente[]>(await api.get("/v1/ponto/pendentes")) ?? []);
    } catch {
      setPendentes([]);
    }
  }, []);

  const carregar = useCallback(async () => {
    if (!userId) return;
    setCarregando(true);
    setErroCarga(false);
    setAviso("");
    const params = { userId, de, ate };
    try {
      const [rb, rf] = await Promise.all([
        api.get("/v1/ponto/registros", { params }),
        api.get("/v1/ponto/folha", { params }),
      ]);
      setBatidas(corpo<Batida[]>(rb) ?? []);
      const folha = corpo<Folha>(rf);
      setAbonos(folha.dias.flatMap((d) => d.abonos));
    } catch (err) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 400) setAviso(getErrorMessage(err));
      else setErroCarga(true);
    } finally {
      setCarregando(false);
    }
  }, [userId, de, ate]);

  useEffect(() => { void carregarPendentes(); }, [carregarPendentes]);
  useEffect(() => { void carregar(); }, [carregar]);

  const recarregar = () => { void carregarPendentes(); void carregar(); };

  const decidir = async (p: Pendente, situacao: "valida" | "recusada") => {
    try {
      await api.put(`/v1/ponto/registros/${p.id}/situacao`, { situacao });
      showToast("success", situacao === "valida" ? "Batida autorizada." : "Batida recusada.");
      recarregar();
    } catch (err) {
      showToast("error", getErrorMessage(err));
    }
  };

  const confirmarExclusao = (titulo: string, mensagem: string, url: string, sucesso: string) =>
    askConfirm({
      title: titulo,
      message: mensagem,
      confirmLabel: "Excluir",
      variant: "danger",
      onConfirm: async () => {
        try {
          await api.delete(url);
          showToast("success", sucesso);
          recarregar();
        } catch (err) {
          showToast("error", getErrorMessage(err));
        } finally {
          closeDialog();
        }
      },
    });

  const abrirBatida = (b: Batida | null) => {
    setErro("");
    setEdicao({ tipo: "batida", batida: b, data: b?.data ?? hojeIso(), hora: b?.hora ?? "", motivo: "" });
  };

  const abrirAbono = () => {
    setErro("");
    setEdicao({ tipo: "abono", data: hojeIso(), turno: 1, tipoAbono: tiposAbono[0] ?? "", observacao: "" });
  };

  const gravar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!edicao) return;
    setGravando(true);
    setErro("");
    try {
      if (edicao.tipo === "batida") {
        const corpoBatida = { dataHora: isoDeBrasilia(edicao.data, edicao.hora), motivo: edicao.motivo };
        if (edicao.batida) await api.put(`/v1/ponto/registros/${edicao.batida.id}`, corpoBatida);
        else await api.post("/v1/ponto/registros", { ...corpoBatida, userId });
        showToast("success", edicao.batida ? "Batida alterada." : "Batida incluída.");
      } else {
        await api.post("/v1/ponto/abonos", {
          userId,
          data: edicao.data,
          turno: edicao.turno,
          tipoAbono: edicao.tipoAbono,
          observacao: edicao.observacao || undefined,
        });
        showToast("success", "Turno abonado.");
      }
      setEdicao(null);
      recarregar();
    } catch (err) {
      setErro(getErrorMessage(err));
    } finally {
      setGravando(false);
    }
  };

  const nomeUsuario = usuarios.find((u) => u.id === userId)?.nome ?? "";

  return (
    <div className="space-y-6">
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <ConfirmDialog open={dialog.open} title={dialog.title} message={dialog.message} confirmLabel={dialog.confirmLabel} variant={dialog.variant} onConfirm={dialog.onConfirm} onCancel={closeDialog} />

      <div>
        <h1 className="text-xl font-semibold text-gray-800 dark:text-white">Ajustes e Abonos de Ponto</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
          Autorize batidas, corrija o ponto e abone turnos. Cada alteração guarda o motivo e quem fez.
        </p>
      </div>

      {pendentes.length > 0 && (
        <section className="space-y-2" aria-labelledby="ponto-pendentes">
          <h2 id="ponto-pendentes" className={sectionTitleCls}>Aguardando autorização ({pendentes.length})</h2>
          <div className={tableCardCls}>
            <table className="w-full text-sm">
              <thead className="border-b border-gray-200 dark:border-white/10">
                <tr>
                  <th className={thCls}>Usuário</th>
                  <th className={cn(thCls, "text-right")}>Data e hora</th>
                  <th className={thCls}>Motivo</th>
                  <th className={thAcoesCls}><span className="sr-only">Ações</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {pendentes.map((p) => (
                  <tr key={p.id} className={trRowCls}>
                    <td className={tdCls}>{p.usuario}</td>
                    <td className={cn(tdCls, "text-right tabular-nums")}>{horaDeBrasilia(p.dataHora)}</td>
                    <td className={tdCls}>{p.motivo ?? "—"}</td>
                    <td className={tdAcoesCls}>
                      {pode.canEdit && (
                        <div className="flex justify-end gap-2">
                          <Botao variante="secundario" className="py-1" icone={<Check size={14} />} onClick={() => decidir(p, "valida")}>Autorizar</Botao>
                          <Botao variante="discreto" className="py-1" onClick={() => decidir(p, "recusada")}>Recusar</Botao>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4">
        <div className="flex flex-wrap items-end gap-4">
          <div className="w-64">
            <label htmlFor="ajuste-usuario" className={`${labelCls} block mb-1`}>Usuário</label>
            <select id="ajuste-usuario" value={userId} onChange={(e) => setUserId(e.target.value)} className={selectCls}>
              <option value="">Escolha o usuário</option>
              {usuarios.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="ajuste-de" className={`${labelCls} block mb-1`}>Período de</label>
            <DateInput id="ajuste-de" value={de} onChange={(e) => setDe(e.target.value)} />
          </div>
          <div>
            <label htmlFor="ajuste-ate" className={`${labelCls} block mb-1`}>Até</label>
            <DateInput id="ajuste-ate" value={ate} onChange={(e) => setAte(e.target.value)} />
          </div>
          {userId && (
            <div className="ml-auto flex gap-2 pb-0.5">
              {pode.canCreate && <Botao variante="secundario" icone={<Plus size={16} />} onClick={() => abrirBatida(null)}>Incluir batida</Botao>}
              {pode.canCreate && <Botao variante="secundario" icone={<Plus size={16} />} onClick={abrirAbono}>Abonar turno</Botao>}
            </div>
          )}
        </div>
      </div>

      {!userId ? (
        <ListaVazia titulo="Escolha o usuário" descricao="As batidas e os abonos do período aparecem aqui." />
      ) : (
        <>
          <section className="space-y-2" aria-labelledby="ponto-batidas">
            <h2 id="ponto-batidas" className={sectionTitleCls}>Batidas de {nomeUsuario}</h2>
            <div className={tableCardCls}>
              <table className="w-full text-sm">
                <thead className="border-b border-gray-200 dark:border-white/10">
                  <tr>
                    <th className={thCls}>Data</th>
                    <th className={cn(thCls, "text-right")}>Hora</th>
                    <th className={thCls}>Situação</th>
                    <th className={thCls}>Observação</th>
                    <th className={thAcoesCls}><span className="sr-only">Ações</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                  {carregando ? (
                    <EsqueletoTabela comoLinhas colunas={5} linhas={4} />
                  ) : erroCarga ? (
                    <ErroCarregamento comoLinha colunas={5} oQue="as batidas" aoTentarDeNovo={carregar} />
                  ) : aviso ? (
                    <ListaVazia comoLinha colunas={5} titulo={aviso} descricao="Ajuste as datas do período." />
                  ) : batidas.length === 0 ? (
                    <ListaVazia comoLinha colunas={5} titulo="Nenhuma batida no período" />
                  ) : (
                    batidas.map((b) => (
                      <tr key={b.id} className={trRowCls}>
                        <td className={cn(tdCls, "tabular-nums")}>{dataBr(b.data)}</td>
                        <td className={cn(tdCls, "text-right tabular-nums")}>{b.hora}</td>
                        <td className={cn(tdCls, b.situacao === "recusada" && "text-red-600", b.situacao === "pendente" && "text-amber-700")}>{SITUACOES[b.situacao]}</td>
                        <td className={tdCls}>
                          {b.origem === "ajuste" && <span className="text-2xs text-gray-500 mr-1">Ajuste{b.alteradoPor ? ` por ${b.alteradoPor}` : ""}:</span>}
                          {b.motivo ?? "—"}
                        </td>
                        <td className={tdAcoesCls}>
                          <div className="flex justify-end gap-1">
                            {pode.canEdit && <button type="button" onClick={() => abrirBatida(b)} className={iconBtnCls} title="Alterar" aria-label={`Alterar batida de ${dataBr(b.data)} ${b.hora}`}><Pencil size={15} /></button>}
                            {pode.canDelete && (
                              <button type="button" className={iconBtnCls} title="Excluir" aria-label={`Excluir batida de ${dataBr(b.data)} ${b.hora}`}
                                onClick={() => confirmarExclusao("Excluir batida", `Excluir a batida de ${dataBr(b.data)} às ${b.hora}?`, `/v1/ponto/registros/${b.id}`, "Batida excluída.")}>
                                <Trash2 size={15} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="space-y-2" aria-labelledby="ponto-abonos">
            <h2 id="ponto-abonos" className={sectionTitleCls}>Abonos</h2>
            <div className={tableCardCls}>
              <table className="w-full text-sm">
                <thead className="border-b border-gray-200 dark:border-white/10">
                  <tr>
                    <th className={thCls}>Data</th>
                    <th className={thCls}>Turno</th>
                    <th className={thCls}>Tipo de abono</th>
                    <th className={thCls}>Observação</th>
                    <th className={thAcoesCls}><span className="sr-only">Ações</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                  {carregando ? (
                    <EsqueletoTabela comoLinhas colunas={5} linhas={2} />
                  ) : abonos.length === 0 || erroCarga || aviso ? (
                    <ListaVazia comoLinha colunas={5} titulo="Nenhum abono no período" />
                  ) : (
                    abonos.map((a) => (
                      <tr key={a.id} className={trRowCls}>
                        <td className={cn(tdCls, "tabular-nums")}>{dataBr(a.data)}</td>
                        <td className={tdCls}>{a.turno}º turno</td>
                        <td className={tdCls}>{a.tipoAbono}</td>
                        <td className={tdCls}>{a.observacao ?? "—"}</td>
                        <td className={tdAcoesCls}>
                          {pode.canDelete && (
                            <div className="flex justify-end">
                              <button type="button" className={iconBtnCls} title="Desfazer abono" aria-label={`Desfazer abono de ${dataBr(a.data)}, ${a.turno}º turno`}
                                onClick={() => confirmarExclusao("Desfazer abono", `Desfazer o abono do ${a.turno}º turno de ${dataBr(a.data)}?`, `/v1/ponto/abonos/${a.id}`, "Abono desfeito.")}>
                                <Trash2 size={15} />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {edicao && (
        <Janela aoFechar={() => setEdicao(null)} className={modalOverlayCls}>
          <form onSubmit={gravar} className={cn(modalBoxCls, "max-w-lg")}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>
                {edicao.tipo === "abono" ? "Abonar turno" : edicao.batida ? "Alterar batida" : "Incluir batida"}
              </h2>
              <button type="button" aria-label="Fechar" onClick={() => setEdicao(null)} className={iconBtnCls}><X size={18} /></button>
            </div>
            <div className="px-6 py-4 space-y-4">
              <p className="text-sm text-gray-600 dark:text-gray-300">Usuário: <strong>{nomeUsuario}</strong></p>
              <div className="flex gap-4">
                <div>
                  <label htmlFor="edicao-data" className={`${labelCls} block mb-1`}>Data *</label>
                  <DateInput id="edicao-data" value={edicao.data} onChange={(e) => setEdicao({ ...edicao, data: e.target.value })} />
                </div>
                {edicao.tipo === "batida" ? (
                  <div className="w-32">
                    <label htmlFor="edicao-hora" className={`${labelCls} block mb-1`}>Hora *</label>
                    <input id="edicao-hora" type="time" required value={edicao.hora} onChange={(e) => setEdicao({ ...edicao, hora: e.target.value })} className={inputCls} />
                  </div>
                ) : (
                  <div className="w-44">
                    <label htmlFor="edicao-turno" className={`${labelCls} block mb-1`}>Turno *</label>
                    <select id="edicao-turno" value={edicao.turno} onChange={(e) => setEdicao({ ...edicao, turno: Number(e.target.value) })} className={selectCls}>
                      <option value={1}>1º turno (manhã)</option>
                      <option value={2}>2º turno (tarde)</option>
                      <option value={3}>3º turno (noite)</option>
                    </select>
                  </div>
                )}
              </div>
              {edicao.tipo === "batida" ? (
                <div>
                  <label htmlFor="edicao-motivo" className={`${labelCls} block mb-1`}>Motivo do ajuste *</label>
                  <textarea id="edicao-motivo" required maxLength={500} value={edicao.motivo} onChange={(e) => setEdicao({ ...edicao, motivo: e.target.value })} className={textareaCls} placeholder="Ex.: esqueceu de registrar a entrada" />
                </div>
              ) : (
                <>
                  <div>
                    <label htmlFor="edicao-tipo" className={`${labelCls} block mb-1`}>Tipo de abono *</label>
                    {tiposAbono.length > 0 ? (
                      <select id="edicao-tipo" value={edicao.tipoAbono} onChange={(e) => setEdicao({ ...edicao, tipoAbono: e.target.value })} className={selectCls}>
                        {tiposAbono.map((t) => <option key={t} value={t}>{t}</option>)}
                      </select>
                    ) : (
                      <input id="edicao-tipo" required maxLength={300} value={edicao.tipoAbono} onChange={(e) => setEdicao({ ...edicao, tipoAbono: e.target.value })} className={inputCls} placeholder="Ex.: Atestado médico" />
                    )}
                    <p className="text-2xs text-gray-500 mt-1">A lista vem de Tabelas &gt; Tipos de abono.</p>
                  </div>
                  <div>
                    <label htmlFor="edicao-obs" className={`${labelCls} block mb-1`}>Observação</label>
                    <textarea id="edicao-obs" maxLength={500} value={edicao.observacao} onChange={(e) => setEdicao({ ...edicao, observacao: e.target.value })} className={textareaCls} />
                  </div>
                </>
              )}
              {erro && <p role="alert" className="text-sm text-red-600">{erro}</p>}
            </div>
            <div className={modalFooterCls}>
              <Botao variante="secundario" onClick={() => setEdicao(null)}>Cancelar</Botao>
              <Botao type="submit" carregando={gravando}>Gravar</Botao>
            </div>
          </form>
        </Janela>
      )}
    </div>
  );
}
