/*
 * Quadro societário da empresa e e-mail das publicações do DJEN: cada sócio tem o nome
 * usado para buscar no Diário e o e-mail que recebe as publicações encontradas.
 */
import { useCallback, useEffect, useState } from "react";
import { isAxiosError } from "axios";
import { Pencil, Plus, Save, Trash2, X } from "lucide-react";
import { api, getErrorMessage } from "../../../services/api";
import { Janela } from "../../../components/ui/Janela";
import { Botao } from "../../../components/ui/Botao";
import { EtiquetaStatus } from "../../../components/ui/EtiquetaStatus";
import {
  iconBtnCls,
  inputCls,
  labelCls,
  maskCpf,
  modalBoxCls,
  modalFooterCls,
  modalHeaderCls,
  modalOverlayCls,
  modalTitleCls,
  tdCls,
  thCls,
  trRowCls,
} from "../../../styles/form";

interface Socio {
  id: number;
  nome: string;
  nomeBusca: string | null;
  cpf: string | null;
  email: string | null;
  buscarDjen: boolean;
  ativo: boolean;
}

interface Props {
  empresa: { id: number; razaoSocial: string };
  podeEditar: boolean;
  aoFechar: () => void;
}

const VAZIO = { nome: "", nomeBusca: "", cpf: "", email: "", buscarDjen: false, ativo: true };

export function QuadroSocietarioModal({ empresa, podeEditar, aoFechar }: Props) {
  const url = `/v1/empresas/${empresa.id}/socios`;
  const [socios, setSocios] = useState<Socio[] | null>(null);
  const [erroLista, setErroLista] = useState(false);
  const [editando, setEditando] = useState<number | "novo" | null>(null);
  const [form, setForm] = useState(VAZIO);
  const [erro, setErro] = useState<string | null>(null);
  const [gravando, setGravando] = useState(false);

  const carregar = useCallback(async () => {
    setErroLista(false);
    try {
      const r = await api.get(url);
      setSocios((r.data?.data ?? r.data) as Socio[]);
    } catch {
      setErroLista(true);
    }
  }, [url]);

  useEffect(() => { void carregar(); }, [carregar]);

  const editar = (s?: Socio) => {
    setErro(null);
    setForm(s
      ? { nome: s.nome, nomeBusca: s.nomeBusca ?? "", cpf: s.cpf ? maskCpf(s.cpf) : "", email: s.email ?? "", buscarDjen: s.buscarDjen, ativo: s.ativo }
      : VAZIO);
    setEditando(s ? s.id : "novo");
  };

  const gravar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nome.trim()) return setErro("Informe o nome do sócio.");
    if (form.buscarDjen && !form.email.trim()) return setErro("Para buscar no DJEN, informe o e-mail que recebe as publicações.");
    setGravando(true);
    setErro(null);
    const payload = { ...form, nomeBusca: form.nomeBusca.trim() || null, cpf: form.cpf || null, email: form.email.trim() || null };
    try {
      if (editando === "novo") await api.post(url, payload);
      else await api.put(`${url}/${editando}`, payload);
      setEditando(null);
      void carregar();
    } catch (err) {
      const status = isAxiosError(err) ? err.response?.status : undefined;
      setErro(status === 400 || status === 409 ? getErrorMessage(err) : "Erro ao gravar o sócio. Tente novamente.");
    } finally {
      setGravando(false);
    }
  };

  const remover = async (s: Socio) => {
    try {
      await api.delete(`${url}/${s.id}`);
      void carregar();
    } catch {
      setErro("Erro ao remover o sócio. Tente novamente.");
    }
  };

  return (
    <Janela aoFechar={aoFechar} className={modalOverlayCls}>
      <div className={`${modalBoxCls} !max-w-3xl`}>
        <div className={modalHeaderCls}>
          <h2 className={modalTitleCls}>Quadro societário — {empresa.razaoSocial}</h2>
          <button type="button" aria-label="Fechar" onClick={aoFechar} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"><X size={18} /></button>
        </div>

        <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
          <p className="text-sm text-gray-600 dark:text-gray-300">
            Marque "Buscar no DJEN" para que as publicações em nome do sócio sejam enviadas para o e-mail dele.
            Use "Nome para busca" quando o nome no Diário for diferente do cadastro.
          </p>

          {editando === null && podeEditar && (
            <Botao onClick={() => editar()} icone={<Plus size={16} />}>Incluir sócio</Botao>
          )}

          {editando !== null && (
            <form onSubmit={gravar} aria-label="Dados do sócio" className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-gray-200 dark:border-gray-700 p-4">
              <div>
                <label htmlFor="socio-nome" className={labelCls}>Sócio *</label>
                <input id="socio-nome" className={inputCls} value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} />
              </div>
              <div>
                <label htmlFor="socio-nome-busca" className={labelCls}>Nome para busca no Diário</label>
                <input id="socio-nome-busca" className={inputCls} value={form.nomeBusca} onChange={(e) => setForm({ ...form, nomeBusca: e.target.value })} placeholder="Se vazio, usa o nome do sócio" />
              </div>
              <div>
                <label htmlFor="socio-cpf" className={labelCls}>CPF</label>
                <input id="socio-cpf" className={inputCls} value={form.cpf} onChange={(e) => setForm({ ...form, cpf: maskCpf(e.target.value) })} />
              </div>
              <div>
                <label htmlFor="socio-email" className={labelCls}>E-mail das publicações</label>
                <input id="socio-email" type="email" className={inputCls} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </div>
              <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                <input type="checkbox" checked={form.buscarDjen} onChange={(e) => setForm({ ...form, buscarDjen: e.target.checked })} />
                Buscar no DJEN
              </label>
              <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                <input type="checkbox" checked={form.ativo} onChange={(e) => setForm({ ...form, ativo: e.target.checked })} />
                Ativo
              </label>
              {erro && <p role="alert" className="sm:col-span-2 text-sm text-red-600">{erro}</p>}
              <div className="sm:col-span-2 flex justify-end gap-2">
                <Botao type="button" variante="secundario" onClick={() => setEditando(null)}>Cancelar</Botao>
                <Botao type="submit" carregando={gravando} icone={<Save size={16} />}>Gravar sócio</Botao>
              </div>
            </form>
          )}

          {erroLista ? (
            <p role="alert" className="text-sm text-red-600">Não foi possível carregar o quadro societário. <button type="button" className="underline" onClick={() => void carregar()}>Tentar de novo</button></p>
          ) : socios === null ? (
            <p role="status" className="text-sm text-gray-400">Carregando…</p>
          ) : socios.length === 0 ? (
            <p className="text-sm text-gray-400">Nenhum sócio cadastrado.</p>
          ) : (
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  <th className={thCls}>Sócio</th>
                  <th className={thCls}>Nome para busca</th>
                  <th className={thCls}>CPF</th>
                  <th className={thCls}>E-mail</th>
                  <th className={thCls}>DJEN</th>
                  <th className={thCls}>Situação</th>
                  {podeEditar && <th className={thCls}><span className="sr-only">Ações</span></th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {socios.map((s) => (
                  <tr key={s.id} className={trRowCls}>
                    <td className={tdCls}>{s.nome}</td>
                    <td className={tdCls}>{s.nomeBusca ?? "—"}</td>
                    <td className={tdCls}>{s.cpf ? maskCpf(s.cpf) : "—"}</td>
                    <td className={tdCls}>{s.email ?? "—"}</td>
                    <td className={tdCls}>{s.buscarDjen ? "Sim" : "Não"}</td>
                    <td className={tdCls}><EtiquetaStatus status={s.ativo ? "Ativo" : "Inativo"} /></td>
                    {podeEditar && (
                      <td className={tdCls}>
                        <div className="flex gap-1">
                          <button type="button" aria-label={`Editar ${s.nome}`} title="Editar" onClick={() => editar(s)} className={iconBtnCls}><Pencil size={15} /></button>
                          <button type="button" aria-label={`Remover ${s.nome}`} title="Remover" onClick={() => void remover(s)} className={iconBtnCls}><Trash2 size={15} /></button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className={modalFooterCls}>
          <Botao variante="secundario" onClick={aoFechar}>Fechar</Botao>
        </div>
      </div>
    </Janela>
  );
}
