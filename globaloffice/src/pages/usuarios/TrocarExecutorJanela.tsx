/*
 * Janela "Trocar executor" da tela Usuários: passa o trabalho em aberto de um usuário
 * para outro (tarefas, agendas, prazos, RPVs, gestor de processos, tarefas da cobrança).
 * O histórico continua no nome de quem fez. Regras no backend: users/trocar-executor.ts.
 */
import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { api, getErrorMessage } from "../../services/api";
import { Janela } from "../../components/ui/Janela";
import { Botao } from "../../components/ui/Botao";
import { labelCls, selectCls, formAlertCls } from "../../styles/form";

interface Usuario { id: string; nome: string; isActive?: boolean }
interface Resultado { de: string; para: string; resultado: { descricao: string; registros: number }[] }

export function TrocarExecutorJanela({ aoFechar }: { aoFechar: () => void }) {
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [de, setDe] = useState("");
  const [para, setPara] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  const [resultado, setResultado] = useState<Resultado | null>(null);

  useEffect(() => {
    api.get("/v1/users", { params: { limit: 100 } })
      .then((res) => {
        // A API devolve { success, data: { data: [...], pagination } }
        const corpo = res.data?.data ?? res.data;
        const lista: Usuario[] = Array.isArray(corpo) ? corpo : corpo?.data ?? [];
        setUsuarios([...lista].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")));
      })
      .catch(() => setErro("Não foi possível carregar os usuários."));
  }, []);

  const confirmar = async () => {
    setErro("");
    if (!de || !para) { setErro("Escolha os dois usuários."); return; }
    if (de === para) { setErro("Escolha dois usuários diferentes."); return; }
    setEnviando(true);
    try {
      const res = await api.post("/v1/users/trocar-executor", { deUserId: de, paraUserId: para });
      setResultado(res.data?.data ?? res.data);
    } catch (e) {
      setErro(getErrorMessage(e) || "Não foi possível trocar o executor.");
    } finally {
      setEnviando(false);
    }
  };

  const totalTrocado = resultado?.resultado.reduce((s, r) => s + r.registros, 0) ?? 0;

  return (
    <Janela aoFechar={aoFechar} className="fixed inset-0 bg-black/50 z-janela flex items-center justify-center px-4">
      <div className="bg-white dark:bg-gray-800 rounded-2xl w-full max-w-md shadow-xl flex flex-col max-h-[85vh]">
        <div className="flex items-center justify-between p-5 border-b border-gray-100 dark:border-gray-700 shrink-0">
          <h2 className="text-base font-semibold text-gray-800 dark:text-white">Trocar executor</h2>
          <button aria-label="Fechar" onClick={aoFechar} className="text-gray-400 hover:text-gray-600"><X size={18} /></button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          {resultado ? (
            <div className="space-y-3 text-sm text-gray-700 dark:text-gray-300">
              <p>
                {totalTrocado === 0
                  ? `${resultado.de} não tinha trabalho em aberto. Nada foi alterado.`
                  : `${totalTrocado} registro${totalTrocado !== 1 ? "s" : ""} passaram de ${resultado.de} para ${resultado.para}:`}
              </p>
              {totalTrocado > 0 && (
                <ul className="space-y-1">
                  {resultado.resultado.filter((r) => r.registros > 0).map((r) => (
                    <li key={r.descricao} className="flex justify-between">
                      <span>{r.descricao}</span>
                      <span className="tabular-nums">{r.registros}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : (
            <>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Passa para outro usuário o trabalho que ainda está em aberto: tarefas, compromissos das
                agendas, prazos, RPVs sem baixa, processos em que é gestor e tarefas da cobrança.
                O que já foi feito continua no nome de quem fez.
              </p>
              <div>
                <label htmlFor="trocar-executor-de" className={`${labelCls} block mb-1`}>Do usuário</label>
                <select id="trocar-executor-de" value={de} onChange={(e) => setDe(e.target.value)} className={selectCls}>
                  <option value="">Selecione</option>
                  {usuarios.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="trocar-executor-para" className={`${labelCls} block mb-1`}>Para o usuário</label>
                <select id="trocar-executor-para" value={para} onChange={(e) => setPara(e.target.value)} className={selectCls}>
                  <option value="">Selecione</option>
                  {usuarios.filter((u) => u.id !== de && u.isActive !== false).map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
                </select>
              </div>
              {erro && <div role="alert" className={formAlertCls}>{erro}</div>}
            </>
          )}
        </div>

        <div className="flex justify-end gap-2 p-5 border-t border-gray-100 dark:border-gray-700 shrink-0">
          {resultado ? (
            <Botao onClick={aoFechar}>Fechar</Botao>
          ) : (
            <>
              <Botao variante="secundario" onClick={aoFechar}>Cancelar</Botao>
              <Botao onClick={confirmar} carregando={enviando}>Confirmar troca</Botao>
            </>
          )}
        </div>
      </div>
    </Janela>
  );
}
