/*
 * GradesHorarioPage — Controle de Ponto > Grade de Horários.
 * Até três turnos por dia (manhã, tarde e noite), tolerância e quando a hora extra vale.
 * O usuário recebe a grade no cadastro de usuários. Rota: /administrativo/ponto/grades.
 */
import { useCallback, useEffect, useState } from "react";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import {
  checkboxCls,
  checkLabelCls,
  iconBtnCls,
  inputCls,
  labelCls,
  modalBoxCls,
  modalFooterCls,
  modalHeaderCls,
  modalOverlayCls,
  modalTitleCls,
  tableCardCls,
  tdAcoesCls,
  tdCls,
  thAcoesCls,
  thCls,
  trRowCls,
} from "../../../styles/form";
import { api, getErrorMessage } from "../../../services/api";
import { useToast } from "../../../hooks/useToast";
import { useConfirmDialog } from "../../../hooks/useConfirmDialog";
import { usePermission } from "../../../hooks/usePermission";
import { Toast } from "../../../components/common/Toast";
import { ConfirmDialog } from "../../../components/common/ConfirmDialog";
import { Botao } from "../../../components/ui/Botao";
import { Janela } from "../../../components/ui/Janela";
import { EsqueletoTabela } from "../../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../../components/ui/ErroCarregamento";
import { ListaVazia } from "../../../components/ui/ListaVazia";
import { cn } from "../../../utils";
import { corpo, descreverTurnos, type Grade, type Turno } from "./comum";

const TURNOS = ["1º turno (manhã)", "2º turno (tarde)", "3º turno (noite)"];

type Form = Omit<Grade, "id" | "usuarios">;

const vazio = (): Form => ({
  titulo: "",
  turnos: [
    { entrada: "08:00", saida: "12:00" },
    { entrada: "13:00", saida: "18:00" },
    { entrada: null, saida: null },
  ],
  toleranciaMin: 10,
  extraSabado: false,
  extraDomingo: false,
  extraFeriado: false,
});

const extras = (g: Grade) =>
  [g.extraSabado && "sábado", g.extraDomingo && "domingo", g.extraFeriado && "feriado"].filter(Boolean).join(", ") || "—";

export default function GradesHorarioPage() {
  const pode = usePermission("grade-horarios");
  const { toast, showToast } = useToast();
  const { dialog, askConfirm, closeDialog } = useConfirmDialog();
  const [grades, setGrades] = useState<Grade[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erroCarga, setErroCarga] = useState(false);
  const [editando, setEditando] = useState<Grade | null>(null);
  const [aberta, setAberta] = useState(false);
  const [form, setForm] = useState<Form>(vazio());
  const [gravando, setGravando] = useState(false);
  const [erro, setErro] = useState("");

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErroCarga(false);
    try {
      setGrades(corpo<Grade[]>(await api.get("/v1/ponto/grades")) ?? []);
    } catch {
      setErroCarga(true);
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => { void carregar(); }, [carregar]);

  const abrir = (g: Grade | null) => {
    setEditando(g);
    setErro("");
    setForm(g ? {
      titulo: g.titulo,
      turnos: [0, 1, 2].map((i) => g.turnos[i] ?? { entrada: null, saida: null }),
      toleranciaMin: g.toleranciaMin,
      extraSabado: g.extraSabado,
      extraDomingo: g.extraDomingo,
      extraFeriado: g.extraFeriado,
    } : vazio());
    setAberta(true);
  };

  const mudarTurno = (i: number, campo: keyof Turno, valor: string) =>
    setForm((f) => ({ ...f, turnos: f.turnos.map((t, j) => (j === i ? { ...t, [campo]: valor || null } : t)) }));

  const gravar = async (e: React.FormEvent) => {
    e.preventDefault();
    setGravando(true);
    setErro("");
    try {
      if (editando) await api.put(`/v1/ponto/grades/${editando.id}`, form);
      else await api.post("/v1/ponto/grades", form);
      showToast("success", editando ? "Grade alterada." : "Grade cadastrada.");
      setAberta(false);
      void carregar();
    } catch (err) {
      setErro(getErrorMessage(err));
    } finally {
      setGravando(false);
    }
  };

  const excluir = (g: Grade) =>
    askConfirm({
      title: "Excluir grade",
      message: `Excluir a grade "${g.titulo}"?`,
      confirmLabel: "Excluir",
      variant: "danger",
      onConfirm: async () => {
        try {
          await api.delete(`/v1/ponto/grades/${g.id}`);
          showToast("success", "Grade excluída.");
          void carregar();
        } catch (err) {
          showToast("error", getErrorMessage(err));
        } finally {
          closeDialog();
        }
      },
    });

  return (
    <div className="space-y-4">
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <ConfirmDialog open={dialog.open} title={dialog.title} message={dialog.message} confirmLabel={dialog.confirmLabel} variant={dialog.variant} onConfirm={dialog.onConfirm} onCancel={closeDialog} />

      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-gray-800 dark:text-white">Grade de Horários</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            Os horários de trabalho de cada equipe. Cada usuário recebe a sua grade no cadastro de usuários.
          </p>
        </div>
        {pode.canCreate && <Botao icone={<Plus size={16} />} onClick={() => abrir(null)}>Nova grade</Botao>}
      </div>

      <div className={tableCardCls}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-gray-200 dark:border-white/10">
              <tr>
                <th className={thCls}>Título</th>
                <th className={thCls}>Horários</th>
                <th className={cn(thCls, "text-right")}>Tolerância</th>
                <th className={thCls}>Trabalho extra em</th>
                <th className={cn(thCls, "text-right")}>Usuários</th>
                <th className={thAcoesCls}><span className="sr-only">Ações</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {carregando ? (
                <EsqueletoTabela comoLinhas colunas={6} />
              ) : erroCarga ? (
                <ErroCarregamento comoLinha colunas={6} oQue="as grades" aoTentarDeNovo={carregar} />
              ) : grades.length === 0 ? (
                <ListaVazia
                  comoLinha
                  colunas={6}
                  titulo="Nenhuma grade cadastrada"
                  descricao="Cadastre os horários de trabalho para calcular a folha de ponto."
                  acao={pode.canCreate ? { rotulo: "Nova grade", aoClicar: () => abrir(null) } : undefined}
                />
              ) : (
                grades.map((g) => (
                  <tr key={g.id} className={trRowCls}>
                    <td className={cn(tdCls, "font-medium")}>{g.titulo}</td>
                    <td className={cn(tdCls, "tabular-nums")}>{descreverTurnos(g.turnos)}</td>
                    <td className={cn(tdCls, "text-right tabular-nums")}>{g.toleranciaMin} min</td>
                    <td className={tdCls}>{extras(g)}</td>
                    <td className={cn(tdCls, "text-right tabular-nums")}>{g.usuarios}</td>
                    <td className={tdAcoesCls}>
                      <div className="flex justify-end gap-1">
                        {pode.canEdit && (
                          <button type="button" onClick={() => abrir(g)} className={iconBtnCls} title="Alterar" aria-label={`Alterar ${g.titulo}`}><Pencil size={15} /></button>
                        )}
                        {pode.canDelete && (
                          <button type="button" onClick={() => excluir(g)} className={iconBtnCls} title="Excluir" aria-label={`Excluir ${g.titulo}`}><Trash2 size={15} /></button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {aberta && (
        <Janela aoFechar={() => setAberta(false)} className={modalOverlayCls}>
          <form onSubmit={gravar} className={cn(modalBoxCls, "max-w-xl")}>
            <div className={modalHeaderCls}>
              <h2 className={modalTitleCls}>{editando ? "Alterar grade" : "Nova grade"}</h2>
              <button type="button" aria-label="Fechar" onClick={() => setAberta(false)} className={iconBtnCls}><X size={18} /></button>
            </div>
            <div className="px-6 py-4 space-y-4">
              <div>
                <label htmlFor="grade-titulo" className={`${labelCls} block mb-1`}>Título *</label>
                <input id="grade-titulo" value={form.titulo} maxLength={100} required onChange={(e) => setForm({ ...form, titulo: e.target.value })} className={inputCls} />
              </div>
              <fieldset className="space-y-2">
                <legend className={`${labelCls} block mb-1`}>Horários (deixe em branco o turno que não existe)</legend>
                {TURNOS.map((rotulo, i) => (
                  <div key={rotulo} className="grid grid-cols-[1fr_auto_auto] items-center gap-3">
                    <span className="text-sm text-gray-700 dark:text-gray-300">{rotulo}</span>
                    <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
                      Entrada
                      <input type="time" aria-label={`Entrada do ${rotulo}`} value={form.turnos[i]?.entrada ?? ""} onChange={(e) => mudarTurno(i, "entrada", e.target.value)} className={cn(inputCls, "w-28")} />
                    </label>
                    <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
                      Saída
                      <input type="time" aria-label={`Saída do ${rotulo}`} value={form.turnos[i]?.saida ?? ""} onChange={(e) => mudarTurno(i, "saida", e.target.value)} className={cn(inputCls, "w-28")} />
                    </label>
                  </div>
                ))}
              </fieldset>
              <div className="w-48">
                <label htmlFor="grade-tolerancia" className={`${labelCls} block mb-1`}>Tolerância (minutos)</label>
                <input id="grade-tolerancia" type="number" min={0} max={120} value={form.toleranciaMin} onChange={(e) => setForm({ ...form, toleranciaMin: Number(e.target.value) })} className={inputCls} />
                <p className="text-2xs text-gray-500 mt-1">Batidas até esse tempo antes ou depois dos horários não contam como fora da grade.</p>
              </div>
              <fieldset>
                <legend className={`${labelCls} block mb-1`}>Permitir trabalho extra (batidas fora da grade) em</legend>
                <div className="flex flex-wrap gap-4">
                  {([["extraSabado", "Sábado"], ["extraDomingo", "Domingo"], ["extraFeriado", "Feriado"]] as const).map(([campo, rotulo]) => (
                    <label key={campo} className={checkLabelCls}>
                      <input type="checkbox" checked={form[campo]} onChange={(e) => setForm({ ...form, [campo]: e.target.checked })} className={checkboxCls} />
                      {rotulo}
                    </label>
                  ))}
                </div>
              </fieldset>
              {erro && <p role="alert" className="text-sm text-red-600">{erro}</p>}
            </div>
            <div className={modalFooterCls}>
              <Botao variante="secundario" onClick={() => setAberta(false)}>Cancelar</Botao>
              <Botao type="submit" carregando={gravando}>Gravar</Botao>
            </div>
          </form>
        </Janela>
      )}
    </div>
  );
}
